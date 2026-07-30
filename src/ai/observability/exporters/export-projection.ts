import { REPORT_SECTION_ORDER, type ExecutionReportSection, type ExecutionReportSnapshot } from '../reports/index.js';
import { safeReportErrorMessage } from '../reports/index.js';
import { getExecutionReportExportFormatDetails } from './export-format.js';
import { shouldExportReportSection } from './export-policy.js';
import { createExecutionReportExportWarning } from './export-warnings.js';
import type { ExecutionReportExportContext, ExecutionReportExportDocument, ExecutionReportExportJsonObject, ExecutionReportExportJsonValue, ExecutionReportExportMetadata, ExecutionReportExportValidationResult, ExecutionReportExportWarning, ResolvedExecutionReportExportPolicy } from './export.types.js';
import { containsSensitiveText } from '../../../infrastructure/security/redaction.js';

const DANGEROUS_KEYS = new Set(['__proto__', 'prototype', 'constructor']);
const SENSITIVE_KEY = /api[_-]?key|access[_-]?token|refresh[_-]?token|authorization|bearer[_-]?token|password|secret|credential|cookie|set[_-]?cookie|rawPrompt|systemPrompt|developerPrompt|rawProviderResponse|rawResponse|requestBody|responseBody|chainOfThought|reasoningTrace|unsafeSafetyPayload|stackTrace|stack|environmentVariables|processEnv|providerSdkObject|internalContext|mutableBuilderState/iu;
const UNSAFE_CONTROLS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069]/gu;

const SEVERITY_RANK: Readonly<Record<string, number>> = Object.freeze({ critical: 0, error: 1, warning: 2, info: 3 });
const PRIORITY_RANK: Readonly<Record<string, number>> = Object.freeze({ urgent: 0, critical: 0, high: 1, medium: 2, low: 3, informational: 4, info: 4 });

export interface ExecutionReportExportProjectionResult {
  readonly report: ExecutionReportExportJsonObject;
  readonly warnings: readonly ExecutionReportExportWarning[];
  readonly exportedSections: readonly ExecutionReportSnapshot['sections'][number]['id'][];
  readonly omittedSections: readonly ExecutionReportSnapshot['sections'][number]['id'][];
  readonly truncated: boolean;
  readonly sanitized: boolean;
}

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === 'object' && value !== null;

const isPlainObject = (value: unknown): value is Readonly<Record<string, unknown>> => {
  if (!isRecord(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
};

export const stableExportStringify = (value: unknown): string => {
  if (value === null || typeof value === 'boolean' || typeof value === 'number' || typeof value === 'string') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableExportStringify).join(',')}]`;
  if (typeof value === 'object') {
    const entries = Object.entries(value as Readonly<Record<string, unknown>>).filter(([, entry]) => entry !== undefined).sort(([left], [right]) => left.localeCompare(right));
    return `{${entries.map(([key, entry]) => `${JSON.stringify(key)}:${stableExportStringify(entry)}`).join(',')}}`;
  }
  return JSON.stringify(null);
};

export const stableExportHash = (value: string): string => {
  let hash = 2_166_136_261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16_777_619);
  }
  return (hash >>> 0).toString(36).padStart(7, '0');
};

export const normalizeDisplayLineBreaks = (value: string): string => value.replace(/\r\n|\r|\n/gu, ' ').replace(/\s+/gu, ' ').trim();

export const formatBoolean = (value: boolean): string => value ? 'Yes' : 'No';

export const formatAvailability = (value: unknown): string => {
  if (value === 'available') return 'Available';
  if (value === 'partial') return 'Partial';
  if (value === 'unavailable') return 'Unavailable';
  if (value === 'invalid') return 'Invalid';
  if (value === 'not-applicable') return 'Not applicable';
  if (value === 'omitted') return 'Omitted';
  if (value === undefined || value === null || value === '') return 'Unknown';
  return String(value);
};

export const formatStatus = (value: unknown): string => {
  if (value === 'complete' || value === 'completed') return 'Complete';
  if (value === 'partial') return 'Partial';
  if (value === 'invalid') return 'Invalid';
  if (value === 'unavailable') return 'Unavailable';
  if (value === 'not-applicable') return 'Not applicable';
  if (value === 'omitted') return 'Omitted';
  if (value === undefined || value === null || value === '') return 'Unknown';
  return String(value);
};

export const formatOutcome = (value: unknown): string => value === undefined || value === null || value === '' ? 'Unknown' : String(value);

export const formatSeverity = (value: unknown): string => value === undefined || value === null || value === '' ? 'Unknown' : String(value);

export const formatDuration = (value: unknown): string => {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 'Unknown';
  return value >= 1000 ? `${value} ms (${Math.floor(value / 1000)} s)` : `${value} ms`;
};

export const formatTimestamp = (value: unknown): string => typeof value === 'string' && value.trim().length > 0 ? value : 'Unknown';

const pushWarning = (warnings: ExecutionReportExportWarning[], details: Omit<ExecutionReportExportWarning, 'format' | 'reportId' | 'executionId'>, report: ExecutionReportSnapshot, policy: ResolvedExecutionReportExportPolicy): void => {
  warnings.push(createExecutionReportExportWarning({
    ...details,
    format: policy.format,
    reportId: report.reportId,
    executionId: report.executionId,
  }));
};

const truncateString = (value: string, maximumLength: number, warnings: ExecutionReportExportWarning[], report: ExecutionReportSnapshot, policy: ResolvedExecutionReportExportPolicy): string => {
  const cleaned = normalizeDisplayLineBreaks(safeReportErrorMessage(value).replace(UNSAFE_CONTROLS, ''));
  const sanitized = cleaned !== value || containsSensitiveText(value);
  const safe = containsSensitiveText(cleaned) ? '[sanitized]' : cleaned;
  if (sanitized) {
    pushWarning(warnings, { code: 'EXPORT_VALUE_SANITIZED', source: 'export-builder', message: 'Unsafe export value was sanitized.' }, report, policy);
  }
  if (safe.length <= maximumLength) return safe;
  pushWarning(warnings, { code: 'EXPORT_CONTENT_TRUNCATED', source: 'export-builder', message: 'A string value was truncated during export.', originalCount: safe.length, retainedCount: maximumLength }, report, policy);
  return `${safe.slice(0, Math.max(0, maximumLength - 15))}[truncated]`;
};

const sortedObjectEntries = (value: Readonly<Record<string, unknown>>, preferredOrder: readonly string[] = []): readonly [string, unknown][] => {
  const descriptors = Object.getOwnPropertyDescriptors(value);
  const preferred = preferredOrder.flatMap((key): [string, unknown][] => {
    const descriptor = descriptors[key];
    return descriptor !== undefined && 'value' in descriptor ? [[key, descriptor.value]] : [];
  });
  const preferredSet = new Set(preferredOrder);
  const rest = Object.entries(descriptors)
    .filter(([key, descriptor]) => !preferredSet.has(key) && 'value' in descriptor)
    .map(([key, descriptor]): [string, unknown] => [key, (descriptor as PropertyDescriptor).value])
    .sort(([left], [right]) => left.localeCompare(right));
  return Object.freeze([...preferred, ...rest]);
};

const toSafeJsonValue = (details: {
  readonly value: unknown;
  readonly report: ExecutionReportSnapshot;
  readonly policy: ResolvedExecutionReportExportPolicy;
  readonly warnings: ExecutionReportExportWarning[];
  readonly depth: number;
  readonly seen: WeakSet<object>;
  readonly preferredOrder?: readonly string[];
}): ExecutionReportExportJsonValue | undefined => {
  if (details.depth > details.policy.maximumDepth) {
    pushWarning(details.warnings, { code: 'EXPORT_CONTENT_TRUNCATED', source: 'export-builder', message: 'Export projection maximum depth was reached.', retainedCount: details.policy.maximumDepth }, details.report, details.policy);
    return undefined;
  }
  const value = details.value;
  if (value === null || typeof value === 'boolean') return value;
  if (typeof value === 'string') return truncateString(value, details.policy.maximumStringLength, details.warnings, details.report, details.policy);
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined;
  if (typeof value === 'bigint') {
    pushWarning(details.warnings, { code: 'EXPORT_VALUE_SANITIZED', source: 'export-builder', message: 'BigInt export value was normalized to string.' }, details.report, details.policy);
    return value.toString();
  }
  if (typeof value !== 'object') return undefined;
  if (details.seen.has(value)) {
    pushWarning(details.warnings, { code: 'EXPORT_UNSAFE_VALUE_REMOVED', source: 'export-builder', message: 'Circular export value was removed.' }, details.report, details.policy);
    return undefined;
  }
  details.seen.add(value);
  if (Array.isArray(value)) {
    return Object.freeze(value.map((item) => toSafeJsonValue({ ...details, value: item, depth: details.depth + 1 })).filter((item): item is ExecutionReportExportJsonValue => item !== undefined));
  }
  if (!isPlainObject(value)) {
    pushWarning(details.warnings, { code: 'EXPORT_UNSAFE_VALUE_REMOVED', source: 'export-builder', message: 'Non-plain export value was removed.' }, details.report, details.policy);
    return undefined;
  }
  const output: Record<string, ExecutionReportExportJsonValue> = {};
  let retained = 0;
  const entries = sortedObjectEntries(value, details.preferredOrder ?? []);
  for (const [key, item] of entries) {
    if (retained >= details.policy.maximumMetadataEntries && details.depth > 1) {
      pushWarning(details.warnings, { code: 'EXPORT_METADATA_TRUNCATED', source: 'export-builder', message: 'Export metadata entries were truncated.', originalCount: entries.length, retainedCount: retained }, details.report, details.policy);
      break;
    }
    if (DANGEROUS_KEYS.has(key) || SENSITIVE_KEY.test(key)) {
      pushWarning(details.warnings, { code: 'EXPORT_UNSAFE_VALUE_REMOVED', source: 'export-builder', message: 'Unsafe export key or getter was removed.' }, details.report, details.policy);
      continue;
    }
    const safeValue = toSafeJsonValue({ ...details, value: item, depth: details.depth + 1, preferredOrder: undefined });
    if (safeValue !== undefined) {
      output[key] = safeValue;
      retained += 1;
    }
  }
  return Object.freeze(output);
};

export const projectSafeJsonObject = (value: unknown, report: ExecutionReportSnapshot, policy: ResolvedExecutionReportExportPolicy, warnings: ExecutionReportExportWarning[], preferredOrder: readonly string[] = []): ExecutionReportExportJsonObject => {
  const projected = toSafeJsonValue({ value, report, policy, warnings, depth: 0, seen: new WeakSet<object>(), preferredOrder });
  return isRecord(projected) && !Array.isArray(projected) ? projected as ExecutionReportExportJsonObject : Object.freeze({});
};

const limitedArray = <T>(details: {
  readonly values: readonly T[];
  readonly limit: number;
  readonly code: ExecutionReportExportWarning['code'];
  readonly sectionId?: ExecutionReportExportWarning['sectionId'];
  readonly report: ExecutionReportSnapshot;
  readonly policy: ResolvedExecutionReportExportPolicy;
  readonly warnings: ExecutionReportExportWarning[];
  readonly preserve?: (values: readonly T[], limit: number) => readonly T[];
}): readonly T[] => {
  const selected = details.values.length > details.limit
    ? (details.preserve?.(details.values, details.limit) ?? details.values.slice(0, details.limit))
    : details.values;
  if (selected.length < details.values.length) {
    pushWarning(details.warnings, {
      code: details.code,
      source: 'export-builder',
      message: `${details.sectionId ?? 'export'} entries were truncated for export policy limits.`,
      sectionId: details.sectionId,
      originalCount: details.values.length,
      retainedCount: selected.length,
    }, details.report, details.policy);
  }
  return Object.freeze([...selected]);
};

const preserveDiagnostics = (values: readonly unknown[], limit: number): readonly unknown[] => {
  const ranked = values.map((value, index) => {
    const severity = isRecord(value) && typeof value.severity === 'string' ? value.severity : 'info';
    return { value, index, rank: SEVERITY_RANK[severity] ?? 4 };
  }).sort((left, right) => left.rank - right.rank || left.index - right.index).slice(0, limit).sort((left, right) => left.index - right.index);
  return Object.freeze(ranked.map((item) => item.value));
};

const projectSectionData = (section: ExecutionReportSection, report: ExecutionReportSnapshot, policy: ResolvedExecutionReportExportPolicy, warnings: ExecutionReportExportWarning[]): ExecutionReportExportJsonObject | undefined => {
  if (!policy.includeSectionData) return undefined;
  const data = section.data as Readonly<Record<string, unknown>>;
  if (section.id === 'timeline' && Array.isArray(data.orderedEntries)) {
    return projectSafeJsonObject({
      ...data,
      orderedEntries: limitedArray({ values: data.orderedEntries, limit: policy.maximumTimelineEntries, code: 'EXPORT_TIMELINE_TRUNCATED', sectionId: 'timeline', report, policy, warnings }),
    }, report, policy, warnings);
  }
  if (section.id === 'stages' && Array.isArray(data.stageReports)) {
    return projectSafeJsonObject({
      ...data,
      stageReports: limitedArray({ values: data.stageReports, limit: policy.maximumStageEntries, code: 'EXPORT_STAGES_TRUNCATED', sectionId: 'stages', report, policy, warnings }),
    }, report, policy, warnings);
  }
  if (section.id === 'diagnostics' && Array.isArray(data.findings)) {
    const findings = limitedArray({ values: data.findings, limit: policy.maximumDiagnostics, code: 'EXPORT_DIAGNOSTICS_TRUNCATED', sectionId: 'diagnostics', report, policy, warnings, preserve: preserveDiagnostics });
    const projectedFindings = findings.map((finding) => {
      if (!isRecord(finding)) return finding;
      const evidence = policy.includeDiagnosticEvidence && Array.isArray(finding.evidence)
        ? limitedArray({ values: finding.evidence, limit: policy.maximumEvidenceEntries, code: 'EXPORT_EVIDENCE_TRUNCATED', sectionId: 'diagnostics', report, policy, warnings })
        : Object.freeze([]);
      return Object.freeze({ ...finding, evidence });
    });
    return projectSafeJsonObject({ ...data, findings: projectedFindings }, report, policy, warnings);
  }
  if (section.id === 'recommendations' && Array.isArray(data.recommendations)) {
    return projectSafeJsonObject({
      ...data,
      recommendations: limitedArray({ values: data.recommendations, limit: policy.maximumRecommendations, code: 'EXPORT_RECOMMENDATIONS_TRUNCATED', sectionId: 'recommendations', report, policy, warnings }),
    }, report, policy, warnings);
  }
  if (section.id === 'warnings' && Array.isArray(data.warnings)) {
    return projectSafeJsonObject({
      ...data,
      warnings: limitedArray({ values: data.warnings, limit: policy.maximumWarnings, code: 'EXPORT_WARNINGS_TRUNCATED', sectionId: 'warnings', report, policy, warnings }),
    }, report, policy, warnings);
  }
  if (section.id === 'metadata') {
    return projectSafeJsonObject(data, report, policy, warnings);
  }
  return projectSafeJsonObject(data, report, policy, warnings);
};

const sectionIsEmpty = (section: ExecutionReportSection): boolean => Object.keys(section.data).length === 0;

const shouldKeepSection = (section: ExecutionReportSection, policy: ResolvedExecutionReportExportPolicy): boolean => {
  if (!shouldExportReportSection(policy, section.id)) return false;
  if (!policy.includeUnavailableSections && (section.status === 'unavailable' || section.status === 'invalid' || section.availability === 'unavailable')) return false;
  if (!policy.includeEmptySections && sectionIsEmpty(section)) return false;
  return true;
};

const projectSection = (section: ExecutionReportSection, report: ExecutionReportSnapshot, policy: ResolvedExecutionReportExportPolicy, warnings: ExecutionReportExportWarning[]): ExecutionReportExportJsonObject => {
  const data = projectSectionData(section, report, policy, warnings);
  const projected: Record<string, ExecutionReportExportJsonValue> = {
    id: section.id,
    title: section.title,
    order: section.order,
    status: section.status,
    availability: section.availability,
    available: section.available,
    summary: section.summary,
  };
  if (data !== undefined) projected.data = data;
  if (policy.includeWarnings) projected.warnings = toSafeJsonValue({ value: section.warnings, report, policy, warnings, depth: 0, seen: new WeakSet<object>() }) ?? Object.freeze([]);
  projected.sourceReferences = toSafeJsonValue({ value: section.sourceReferences, report, policy, warnings, depth: 0, seen: new WeakSet<object>() }) ?? Object.freeze([]);
  if (policy.includeMetadata) projected.metadata = projectSafeJsonObject(section.metadata, report, policy, warnings);
  return Object.freeze(projected);
};

export const projectExecutionReportForExport = (report: ExecutionReportSnapshot, policy: ResolvedExecutionReportExportPolicy, _context: ExecutionReportExportContext): ExecutionReportExportProjectionResult => {
  const warnings: ExecutionReportExportWarning[] = [];
  if (report.status === 'partial') {
    pushWarning(warnings, { code: 'EXPORT_REPORT_PARTIAL', source: 'export-validator', message: 'Partial execution report was exported without changing report status.' }, report, policy);
  }
  if (!report.validation.valid) {
    pushWarning(warnings, { code: 'EXPORT_REPORT_INVALID', source: 'export-validator', message: 'Execution report validation did not pass.' }, report, policy);
  }
  const selectedSections = report.sections.filter((section) => shouldKeepSection(section, policy)).slice(0, policy.maximumSections);
  const exportedSections = Object.freeze(selectedSections.map((section) => section.id));
  const omittedSections = Object.freeze(report.sections.filter((section) => !exportedSections.includes(section.id)).map((section) => section.id));
  for (const sectionId of omittedSections) {
    pushWarning(warnings, { code: 'EXPORT_SECTION_OMITTED', source: 'export-policy', message: `Report section '${sectionId}' was omitted by export policy.`, sectionId }, report, policy);
  }
  if (!policy.includeSectionData) pushWarning(warnings, { code: 'EXPORT_SECTION_DATA_OMITTED', source: 'export-policy', message: 'Report section data was omitted by export policy.' }, report, policy);
  if (!policy.includeSourceSummary) pushWarning(warnings, { code: 'EXPORT_SOURCE_SUMMARY_OMITTED', source: 'export-policy', message: 'Report source summary was omitted by export policy.' }, report, policy);
  if (!policy.includeWarnings) pushWarning(warnings, { code: 'EXPORT_WARNINGS_OMITTED', source: 'export-policy', message: 'Report warnings were omitted by export policy.' }, report, policy);
  if (!policy.includeValidation) pushWarning(warnings, { code: 'EXPORT_VALIDATION_OMITTED', source: 'export-policy', message: 'Report validation details were omitted by export policy.' }, report, policy);
  if (!policy.includeMetadata) pushWarning(warnings, { code: 'EXPORT_METADATA_OMITTED', source: 'export-policy', message: 'Report metadata was omitted by export policy.' }, report, policy);
  const projected: Record<string, ExecutionReportExportJsonValue> = {
    schemaVersion: report.schemaVersion,
    reportVersion: report.reportVersion,
    reportId: report.reportId,
    executionId: report.executionId,
    title: report.title,
  };
  if (report.label !== undefined) projected.label = report.label;
  projected.createdAt = report.createdAt;
  projected.status = report.status;
  projected.outcome = report.outcome;
  projected.summary = projectSafeJsonObject(report.summary, report, policy, warnings);
  projected.sections = Object.freeze(selectedSections.map((section) => projectSection(section, report, policy, warnings)));
  if (policy.includeSourceSummary) projected.sourceSummary = projectSafeJsonObject(report.sourceSummary, report, policy, warnings);
  if (policy.includeWarnings) projected.warnings = toSafeJsonValue({ value: limitedArray({ values: report.warnings, limit: policy.maximumWarnings, code: 'EXPORT_WARNINGS_TRUNCATED', report, policy, warnings }), report, policy, warnings, depth: 0, seen: new WeakSet<object>() }) ?? Object.freeze([]);
  if (policy.includeValidation) projected.validation = projectSafeJsonObject(report.validation, report, policy, warnings);
  if (policy.includeMetadata) projected.metadata = projectSafeJsonObject(report.metadata, report, policy, warnings);
  return Object.freeze({
    report: Object.freeze(projected),
    warnings: Object.freeze(warnings),
    exportedSections,
    omittedSections,
    truncated: warnings.some((warning) => String(warning.code).includes('TRUNCATED')),
    sanitized: warnings.some((warning) => warning.code === 'EXPORT_VALUE_SANITIZED' || warning.code === 'EXPORT_UNSAFE_VALUE_REMOVED'),
  });
};

export const createExecutionReportExportMetadata = (details: {
  readonly report: ExecutionReportSnapshot;
  readonly policy: ResolvedExecutionReportExportPolicy;
  readonly context: ExecutionReportExportContext;
}): ExecutionReportExportMetadata => {
  const formatDetails = getExecutionReportExportFormatDetails(details.policy.format);
  const reportTags = details.context.metadataPolicy.includeReportTags ? details.report.metadata.tags : Object.freeze([]);
  const safeTags = Object.freeze([...reportTags, ...details.context.metadataPolicy.safeTags]
    .filter((tag, index, tags) => tag.trim().length > 0 && tags.indexOf(tag) === index)
    .slice(0, details.context.metadataPolicy.maximumTags));
  const fingerprintInput = {
    format: details.policy.format,
    includeSections: details.policy.includeSections,
    includeSourceSummary: details.policy.includeSourceSummary,
    includeWarnings: details.policy.includeWarnings,
    includeValidation: details.policy.includeValidation,
    includeMetadata: details.policy.includeMetadata,
    maximumContentLength: details.policy.maximumContentLength,
    maximumLineLength: details.policy.maximumLineLength,
  };
  return Object.freeze({
    generatedBy: 'orivox-ai-observability-exporters',
    exporterVersion: details.context.exporterVersion,
    exportSchemaVersion: details.context.schemaVersion,
    reportSchemaVersion: details.report.schemaVersion,
    reportVersion: details.report.reportVersion,
    format: details.policy.format,
    contentType: formatDetails.contentType,
    encoding: formatDetails.characterEncoding,
    policyFingerprint: `export-policy-${stableExportHash(stableExportStringify(fingerprintInput))}`,
    safeTags,
  });
};

export const createEmptyExportValidation = (details: {
  readonly warnings: readonly ExecutionReportExportWarning[];
  readonly exportedSections: readonly ExecutionReportSnapshot['sections'][number]['id'][];
  readonly omittedSections: readonly ExecutionReportSnapshot['sections'][number]['id'][];
  readonly contentLength?: number;
  readonly lineCount?: number;
  readonly truncated?: boolean;
  readonly sanitized?: boolean;
}): ExecutionReportExportValidationResult => Object.freeze({
  valid: true,
  formatValid: true,
  reportValid: true,
  policyValid: true,
  contentValid: true,
  serializationValid: true,
  lineSeparatorsValid: true,
  limitsValid: true,
  sanitizationValid: true,
  errors: Object.freeze([]),
  warnings: Object.freeze([...details.warnings]),
  contentLength: details.contentLength ?? 0,
  lineCount: details.lineCount ?? 0,
  truncated: details.truncated ?? false,
  sanitized: details.sanitized ?? false,
  checkedSections: REPORT_SECTION_ORDER,
  exportedSections: Object.freeze([...details.exportedSections]),
  omittedSections: Object.freeze([...details.omittedSections]),
  serializationSafe: true,
});

export const createExecutionReportExportDocument = (details: {
  readonly report: ExecutionReportSnapshot;
  readonly projectedReport: ExecutionReportExportJsonObject;
  readonly metadata: ExecutionReportExportMetadata;
  readonly policy: ResolvedExecutionReportExportPolicy;
  readonly context: ExecutionReportExportContext;
  readonly warnings: readonly ExecutionReportExportWarning[];
  readonly validation: ExecutionReportExportValidationResult;
}): ExecutionReportExportDocument => Object.freeze({
  exportSchemaVersion: details.context.schemaVersion,
  exporterVersion: details.context.exporterVersion,
  format: details.policy.format,
  reportId: details.report.reportId,
  executionId: details.report.executionId,
  createdAt: details.context.createdAt,
  report: details.projectedReport,
  exportMetadata: details.metadata,
  warnings: details.policy.includeExportWarnings ? Object.freeze([...details.warnings]) : Object.freeze([]),
  validation: details.validation,
});

export const sortDiagnosticsForDisplay = (diagnostics: readonly ExecutionReportExportJsonValue[]): readonly ExecutionReportExportJsonValue[] => Object.freeze(diagnostics.map((value, index) => ({ value, index, rank: isRecord(value) && typeof value.severity === 'string' ? SEVERITY_RANK[value.severity] ?? 4 : 4 })).sort((left, right) => left.rank - right.rank || left.index - right.index).map((item) => item.value));

export const sortRecommendationsForDisplay = (recommendations: readonly ExecutionReportExportJsonValue[]): readonly ExecutionReportExportJsonValue[] => Object.freeze(recommendations.map((value, index) => ({ value, index, rank: isRecord(value) && typeof value.priority === 'string' ? PRIORITY_RANK[value.priority] ?? 5 : 5 })).sort((left, right) => left.rank - right.rank || left.index - right.index).map((item) => item.value));
