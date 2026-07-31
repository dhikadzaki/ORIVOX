import type { DiagnosticsSnapshot } from '../diagnostics/index.js';
import type { MetricsSnapshot } from '../metrics/index.js';
import type { TimelineSnapshot } from '../timeline/index.js';
import { ExecutionReportError } from './report-errors.js';
import { REPORT_SCHEMA_VERSION, REPORT_VERSION } from './report-status.js';
import type { ExecutionReportBuildInput, ExecutionReportDataCompleteness, ExecutionReportMetadata, ExecutionReportMetadataSanitizationResult, ExecutionReportPolicy, ExecutionReportSourceConsistency, ExecutionReportSourceSummary, ReportSafeMetadata, ReportSafeValue } from './report.types.js';
import { containsSensitiveText } from '../../../infrastructure/security/redaction.js';

const SENSITIVE_KEY = /api[_-]?key|access[_-]?token|refresh[_-]?token|authorization|password|secret|credential|cookie|set-cookie|session|private[_-]?key|client[_-]?secret|sdk[_-]?object|rawPrompt|systemPrompt|developerPrompt|prompt|rawProviderResponse|rawResponse|responseBody|requestBody|headers|stack|unsafeContent|chainOfThought|reasoningTrace|process[_-]?env|environmentVariable|hostname|hostName|file[_-]?path|filepath|cwd|homeDirectory|filesystemPath|providerSecret/iu;
const DANGEROUS_KEYS = new Set(['__proto__', 'prototype', 'constructor']);

const isPlainObject = (value: unknown): value is Readonly<Record<string, unknown>> => {
  if (value === null || typeof value !== 'object') return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
};

export const containsForbiddenReportContent = (value: unknown): boolean => {
  let text = '';
  try {
    if (typeof value === 'string') {
      text = value;
      return containsSensitiveText(text)
        || /rawPrompt|systemPrompt|developerPrompt|rawProviderResponse|rawResponse|responseBody|requestBody|authorization|api[_-]?key|secret|password|access[_-]?token|refresh[_-]?token|sdk[_-]?object|chainOfThought|reasoningTrace|\/home\/|\/Users\/|[A-Z]:\\/iu.test(text);
    }
    text = JSON.stringify(value) ?? '';
  } catch {
    return true;
  }
  return /rawPrompt|systemPrompt|developerPrompt|rawProviderResponse|rawResponse|responseBody|requestBody|authorization|api[_-]?key|secret|password|access[_-]?token|refresh[_-]?token|sdk[_-]?object|chainOfThought|reasoningTrace|\/home\/|\/Users\/|[A-Z]:\\/iu.test(text);
};

const sanitizeValue = (value: unknown, policy: ExecutionReportPolicy, depth: number, seen: WeakSet<object>, removed: { count: number }): ReportSafeValue => {
  if (depth > policy.maximumMetadataDepth) {
    removed.count += 1;
    return undefined;
  }
  if (value === null || typeof value === 'boolean') return value;
  if (typeof value === 'string') return containsForbiddenReportContent(value) ? undefined : value.slice(0, 512);
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined;
  if (typeof value !== 'object') {
    removed.count += 1;
    return undefined;
  }
  if (seen.has(value)) {
    removed.count += 1;
    return undefined;
  }
  seen.add(value);
  if (Array.isArray(value)) {
    return Object.freeze(value
      .slice(0, policy.maximumMetadataEntries)
      .map((item) => sanitizeValue(item, policy, depth + 1, seen, removed))
      .filter((item) => item !== undefined));
  }
  if (!isPlainObject(value)) {
    removed.count += 1;
    return undefined;
  }
  const safe: Record<string, ReportSafeValue> = {};
  for (const [key, descriptor] of Object.entries(Object.getOwnPropertyDescriptors(value)).slice(0, policy.maximumMetadataEntries)) {
    if (DANGEROUS_KEYS.has(key) || SENSITIVE_KEY.test(key) || !('value' in descriptor)) {
      removed.count += 1;
      continue;
    }
    const sanitized = sanitizeValue(descriptor.value, policy, depth + 1, seen, removed);
    if (sanitized !== undefined) safe[key] = sanitized;
  }
  return Object.freeze(safe);
};

const safeString = (value: unknown, maximumLength: number): string | undefined => {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (trimmed.length === 0 || containsForbiddenReportContent(trimmed)) return undefined;
  return trimmed.slice(0, maximumLength);
};

export const sanitizeOptionalReportText = (value: unknown, maximumLength: number): string | undefined =>
  safeString(value, maximumLength);

export const sanitizeReportText = (value: unknown, maximumLength: number, fallback = '[redacted]'): string =>
  sanitizeOptionalReportText(value, maximumLength) ?? fallback;

export const sanitizeReportScalar = (value: unknown, maximumLength = 512): string | number | boolean | undefined => {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined;
  return sanitizeOptionalReportText(value, maximumLength);
};

export const sanitizeReportSafeMetadata = (metadata: ReportSafeMetadata | undefined, policy: ExecutionReportPolicy): ReportSafeMetadata | undefined => {
  if (metadata === undefined) return undefined;
  const sanitized = sanitizeValue(metadata, policy, 0, new WeakSet<object>(), { count: 0 });
  return isPlainObject(sanitized) ? Object.freeze({ ...sanitized }) : undefined;
};

export const boundedReportTitle = (title: string | undefined, policy: ExecutionReportPolicy): string =>
  safeString(title, policy.maximumTitleLength) ?? 'AI Execution Report';

export const boundedReportLabel = (label: string | undefined, policy: ExecutionReportPolicy): string | undefined =>
  safeString(label, policy.maximumLabelLength);

export const sanitizeReportIdentifier = (value: string | undefined, maximumLength = 160): string | undefined =>
  safeString(value, maximumLength);

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === 'object' && value !== null;

const hasString = (record: Readonly<Record<string, unknown>>, key: string): boolean =>
  typeof record[key] === 'string' && (record[key] as string).length > 0;

const hasRecord = (record: Readonly<Record<string, unknown>>, key: string): boolean =>
  isRecord(record[key]);

const hasArray = (record: Readonly<Record<string, unknown>>, key: string): boolean =>
  Array.isArray(record[key]);

const assertSourceRequired = (record: Readonly<Record<string, unknown>>, key: 'timeline' | 'metrics' | 'diagnostics', label: string): Readonly<Record<string, unknown>> => {
  const value = record[key];
  if (!isRecord(value)) {
    throw new ExecutionReportError({ code: 'REPORT_SOURCE_REQUIRED', message: `Execution report build input requires a ${label}.`, metadata: { source: key } });
  }
  return value;
};

const assertTimelineShape = (timeline: Readonly<Record<string, unknown>>): void => {
  if (!hasString(timeline, 'executionId') || !hasString(timeline, 'schemaVersion') || !hasString(timeline, 'status') || !hasRecord(timeline, 'executionSpan') || !hasArray(timeline, 'entries') || !hasArray(timeline, 'stages') || !hasArray(timeline, 'warnings') || !hasRecord(timeline, 'validation')) {
    throw new ExecutionReportError({ code: 'REPORT_INPUT_INVALID', message: 'Execution report build input requires a valid TimelineSnapshot.' });
  }
};

const assertMetricsShape = (metrics: Readonly<Record<string, unknown>>): void => {
  if (!hasString(metrics, 'executionId') || !hasString(metrics, 'schemaVersion') || !hasString(metrics, 'status') || !hasRecord(metrics, 'availability') || !hasRecord(metrics, 'execution') || !hasArray(metrics, 'stages') || !hasRecord(metrics, 'provider') || !hasRecord(metrics, 'tokens') || !hasRecord(metrics, 'safety') || !hasRecord(metrics, 'confidence') || !hasRecord(metrics, 'retry') || !hasRecord(metrics, 'fallback') || !hasArray(metrics, 'warnings') || !hasRecord(metrics, 'validation')) {
    throw new ExecutionReportError({ code: 'REPORT_INPUT_INVALID', message: 'Execution report build input requires a valid MetricsSnapshot.' });
  }
};

const assertDiagnosticsShape = (diagnostics: Readonly<Record<string, unknown>>): void => {
  if (!hasString(diagnostics, 'executionId') || !hasString(diagnostics, 'schemaVersion') || !hasString(diagnostics, 'status') || !hasRecord(diagnostics, 'summary') || !hasArray(diagnostics, 'diagnostics') || !hasArray(diagnostics, 'warnings') || !hasRecord(diagnostics, 'validation')) {
    throw new ExecutionReportError({ code: 'REPORT_INPUT_INVALID', message: 'Execution report build input requires a valid DiagnosticsSnapshot.' });
  }
};

export const sanitizeReportMetadata = (details: {
  readonly metadata?: ReportSafeMetadata;
  readonly policy: ExecutionReportPolicy;
  readonly schemaVersion: string;
  readonly reportVersion: string;
  readonly executionMode?: string;
}): ExecutionReportMetadataSanitizationResult => {
  const input = details.metadata ?? Object.freeze({});
  const removed = { count: 0 };
  const seen = new WeakSet<object>();
  const values: Record<string, ReportSafeValue> = {};
  const descriptors = Object.getOwnPropertyDescriptors(input);
  const descriptorEntries = Object.entries(descriptors);
  if (descriptorEntries.length > details.policy.maximumMetadataEntries) removed.count += descriptorEntries.length - details.policy.maximumMetadataEntries;
  for (const [key, descriptor] of descriptorEntries.slice(0, details.policy.maximumMetadataEntries)) {
    if (DANGEROUS_KEYS.has(key) || SENSITIVE_KEY.test(key) || !('value' in descriptor)) {
      removed.count += 1;
      continue;
    }
    if (key === 'generatedBy' || key === 'environment' || key === 'applicationVersion' || key === 'correlationId' || key === 'tags' || key === 'executionMode') continue;
    const sanitized = sanitizeValue(descriptor.value, details.policy, 0, seen, removed);
    if (sanitized !== undefined) values[key] = sanitized;
  }
  const tagsDescriptor = descriptors.tags;
  if ('value' in (tagsDescriptor ?? {}) && Array.isArray(tagsDescriptor?.value) && tagsDescriptor.value.length > details.policy.maximumTags) {
    removed.count += tagsDescriptor.value.length - details.policy.maximumTags;
  }
  const tags = 'value' in (tagsDescriptor ?? {}) && Array.isArray(tagsDescriptor?.value)
    ? Object.freeze(tagsDescriptor.value.slice(0, details.policy.maximumTags).map((tag) => safeString(tag, 64)).filter((tag): tag is string => tag !== undefined))
    : Object.freeze([] as string[]);
  const metadata: ExecutionReportMetadata = Object.freeze({
    generatedBy: safeString(descriptors.generatedBy && 'value' in descriptors.generatedBy ? descriptors.generatedBy.value : undefined, 80) ?? 'orivox-ai-observability-reports',
    reportVersion: details.reportVersion,
    schemaVersion: details.schemaVersion,
    ...(safeString(descriptors.executionMode && 'value' in descriptors.executionMode ? descriptors.executionMode.value : details.executionMode, 80) === undefined ? {} : { executionMode: safeString(descriptors.executionMode && 'value' in descriptors.executionMode ? descriptors.executionMode.value : details.executionMode, 80) }),
    ...(safeString(descriptors.environment && 'value' in descriptors.environment ? descriptors.environment.value : undefined, 80) === undefined ? {} : { environment: safeString(descriptors.environment && 'value' in descriptors.environment ? descriptors.environment.value : undefined, 80) }),
    ...(safeString(descriptors.applicationVersion && 'value' in descriptors.applicationVersion ? descriptors.applicationVersion.value : undefined, 80) === undefined ? {} : { applicationVersion: safeString(descriptors.applicationVersion && 'value' in descriptors.applicationVersion ? descriptors.applicationVersion.value : undefined, 80) }),
    ...(safeString(descriptors.correlationId && 'value' in descriptors.correlationId ? descriptors.correlationId.value : undefined, 160) === undefined ? {} : { correlationId: safeString(descriptors.correlationId && 'value' in descriptors.correlationId ? descriptors.correlationId.value : undefined, 160) }),
    tags,
    values: Object.freeze(values),
  });
  return Object.freeze({ metadata, unsafeValuesRemoved: removed.count });
};

export function assertReportBuildInput(input: unknown): asserts input is ExecutionReportBuildInput {
  if (typeof input !== 'object' || input === null) {
    throw new ExecutionReportError({ code: 'REPORT_INPUT_INVALID', message: 'Execution report build input must be an object.' });
  }
  const record = input as Readonly<Record<string, unknown>>;
  const timeline = assertSourceRequired(record, 'timeline', 'TimelineSnapshot');
  const metrics = assertSourceRequired(record, 'metrics', 'MetricsSnapshot');
  const diagnostics = assertSourceRequired(record, 'diagnostics', 'DiagnosticsSnapshot');
  assertTimelineShape(timeline);
  assertMetricsShape(metrics);
  assertDiagnosticsShape(diagnostics);
}

const sourceConsistency = (timeline: TimelineSnapshot, metrics: MetricsSnapshot, diagnostics: DiagnosticsSnapshot): ExecutionReportSourceConsistency => {
  if (!timeline.executionId || !metrics.executionId || !diagnostics.executionId) return 'unavailable';
  return timeline.executionId === metrics.executionId && timeline.executionId === diagnostics.executionId ? 'consistent' : 'mismatch';
};

const metricSourcePartial = (metrics: MetricsSnapshot): boolean =>
  metrics.status === 'partial'
  || metrics.status === 'invalid'
  || metrics.status === 'unavailable'
  || !metrics.validation.valid
  || Object.values(metrics.availability).some((value) => value === 'unavailable' || value === 'omitted' || value === 'invalid');

export const createExecutionReportSourceSummary = (details: {
  readonly timeline: TimelineSnapshot;
  readonly metrics: MetricsSnapshot;
  readonly diagnostics: DiagnosticsSnapshot;
}): ExecutionReportSourceSummary => {
  const consistency = sourceConsistency(details.timeline, details.metrics, details.diagnostics);
  const sourceExecutionIds = Object.freeze([...new Set([details.timeline.executionId, details.metrics.executionId, details.diagnostics.executionId])]);
  const sourcePartial =
    details.timeline.status === 'incomplete'
    || details.timeline.status === 'invalid'
    || !details.timeline.validation.valid
    || metricSourcePartial(details.metrics)
    || details.diagnostics.summary.partial
    || !details.diagnostics.validation.valid;
  return Object.freeze({
    timelineSchemaVersion: details.timeline.schemaVersion,
    timelineStatus: details.timeline.status,
    metricsSchemaVersion: details.metrics.schemaVersion,
    metricsStatus: details.metrics.status,
    diagnosticsSchemaVersion: details.diagnostics.schemaVersion,
    diagnosticsStatus: details.diagnostics.status,
    sourceExecutionIds,
    sourceConsistency: consistency,
    sourceWarningCount: details.timeline.warnings.length + details.metrics.warnings.length + details.diagnostics.warnings.length,
    sourcePartial,
  });
};

export const dataCompletenessFromSources = (sourceSummary: ExecutionReportSourceSummary): ExecutionReportDataCompleteness => {
  if (sourceSummary.sourceConsistency === 'mismatch' || sourceSummary.sourceConsistency === 'invalid') return 'invalid';
  if (sourceSummary.sourceConsistency === 'unavailable') return 'unavailable';
  return sourceSummary.sourcePartial ? 'partial' : 'complete';
};

export const stableReportStringify = (value: unknown): string => {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map((item) => stableReportStringify(item)).join(',')}]`;
  const entries = Object.entries(value as Readonly<Record<string, unknown>>).sort(([left], [right]) => left.localeCompare(right));
  return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${stableReportStringify(item)}`).join(',')}}`;
};

export const stableReportHash = (value: string): string => {
  let hash = 2_166_136_261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16_777_619);
  }
  return (hash >>> 0).toString(36).padStart(7, '0');
};

export const createExecutionReportId = (details: { readonly executionId: string; readonly schemaVersion?: string; readonly reportVersion?: string }): string => `report_${stableReportHash(stableReportStringify({
  executionId: details.executionId,
  schemaVersion: details.schemaVersion ?? REPORT_SCHEMA_VERSION,
  reportVersion: details.reportVersion ?? REPORT_VERSION,
}))}`;
