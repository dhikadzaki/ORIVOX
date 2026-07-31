import type { EventPayloadValue, ExecutionId } from '../events/index.js';
import type { Diagnostic, DiagnosticEvidence, DiagnosticRecommendation, DiagnosticRule, DiagnosticRuleEvaluation, DiagnosticSafeMetadata, DiagnosticSeverity, DiagnosticsPolicy, DiagnosticStatus } from './diagnostics.types.js';
import { containsSensitiveText } from '../../../infrastructure/security/redaction.js';

const SENSITIVE_KEY = /api[_-]?key|access[_-]?token|refresh[_-]?token|authorization|password|secret|credential|cookie|set-cookie|session|private[_-]?key|client[_-]?secret|sdk[_-]?object|rawPrompt|systemPrompt|developerPrompt|prompt|rawResponse|responseBody|requestBody|headers|stack|unsafeContent|chainOfThought|reasoningTrace/iu;
const DANGEROUS_KEYS = new Set(['__proto__', 'prototype', 'constructor']);

const isPlainObject = (value: unknown): value is Readonly<Record<string, unknown>> => {
  if (value === null || typeof value !== 'object') return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
};

const sanitizeValue = (value: unknown, policy: DiagnosticsPolicy, depth: number, seen: WeakSet<object>): EventPayloadValue => {
  if (depth > policy.maximumMetadataDepth) return undefined;
  if (value === null || typeof value === 'boolean') return value;
  if (typeof value === 'string') return containsSensitiveText(value) ? undefined : value;
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined;
  if (typeof value !== 'object') return undefined;
  if (seen.has(value)) return undefined;
  seen.add(value);
  if (Array.isArray(value)) {
    return Object.freeze(value.slice(0, policy.maximumMetadataKeys).map((item) => sanitizeValue(item, policy, depth + 1, seen)).filter((item) => item !== undefined));
  }
  if (!isPlainObject(value)) return undefined;
  const safe: Record<string, EventPayloadValue> = {};
  for (const [key, descriptor] of Object.entries(Object.getOwnPropertyDescriptors(value)).slice(0, policy.maximumMetadataKeys)) {
    if (DANGEROUS_KEYS.has(key) || SENSITIVE_KEY.test(key) || !('value' in descriptor)) continue;
    const sanitized = sanitizeValue(descriptor.value, policy, depth + 1, seen);
    if (sanitized !== undefined) safe[key] = sanitized;
  }
  return Object.freeze(safe);
};

export const sanitizeDiagnosticMetadata = (metadata: DiagnosticSafeMetadata | undefined, policy: DiagnosticsPolicy): DiagnosticSafeMetadata => {
  if (metadata === undefined) return Object.freeze({});
  const safe: Record<string, EventPayloadValue> = {};
  const seen = new WeakSet<object>();
  for (const [key, descriptor] of Object.entries(Object.getOwnPropertyDescriptors(metadata)).slice(0, policy.maximumMetadataKeys)) {
    if (DANGEROUS_KEYS.has(key) || SENSITIVE_KEY.test(key) || !('value' in descriptor)) continue;
    const sanitized = sanitizeValue(descriptor.value, policy, 0, seen);
    if (sanitized !== undefined) safe[key] = sanitized;
  }
  return Object.freeze(safe);
};

export const containsForbiddenDiagnosticContent = (value: unknown): boolean => {
  let text = '';
  try {
    if (typeof value === 'string') {
      text = value;
      return containsSensitiveText(text)
        || /rawPrompt|systemPrompt|developerPrompt|rawResponse|responseBody|requestBody|authorization|api[_-]?key|secret|password|access[_-]?token|refresh[_-]?token|sdk[_-]?object|chainOfThought|reasoningTrace/iu.test(text);
    }
    text = JSON.stringify(value) ?? '';
  } catch {
    return true;
  }
  return /rawPrompt|systemPrompt|developerPrompt|rawResponse|responseBody|requestBody|authorization|api[_-]?key|secret|password|access[_-]?token|refresh[_-]?token|sdk[_-]?object|chainOfThought|reasoningTrace/iu.test(text);
};

const normalizeStatus = (severity: DiagnosticSeverity, status: DiagnosticStatus): DiagnosticStatus => {
  if (status !== 'healthy') return status;
  if (severity === 'critical' || severity === 'error') return 'unhealthy';
  if (severity === 'warning') return 'warning';
  return 'healthy';
};

const stableStringify = (value: unknown): string => {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map((item) => stableStringify(item)).join(',')}]`;
  const entries = Object.entries(value as Readonly<Record<string, unknown>>).sort(([left], [right]) => left.localeCompare(right));
  return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${stableStringify(item)}`).join(',')}}`;
};

const stableHash = (value: string): string => {
  let hash = 2_166_136_261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16_777_619);
  }
  return (hash >>> 0).toString(36).padStart(7, '0');
};

const createFingerprint = (details: {
  readonly executionId: ExecutionId;
  readonly rule: DiagnosticRule;
  readonly evaluation: DiagnosticRuleEvaluation;
  readonly evidence: readonly DiagnosticEvidence[];
}): string => stableHash(stableStringify({
  executionId: details.executionId,
  ruleId: details.rule.id,
  ruleVersion: details.rule.version,
  stageId: details.evaluation.stageId,
  providerId: details.evaluation.providerId,
  reasonCode: details.evaluation.reasonCode,
  evidence: details.evidence.map((item) => ({ label: item.label, value: item.value, stageId: item.stageId, providerId: item.providerId })),
}));

const sanitizeEvidence = (evidence: readonly DiagnosticEvidence[] | undefined, policy: DiagnosticsPolicy): readonly DiagnosticEvidence[] => {
  if (!policy.includeEvidence) return Object.freeze([]);
  return Object.freeze((evidence ?? []).filter((item) => !containsForbiddenDiagnosticContent(item)).slice(0, policy.maximumEvidenceEntries).map((item) => Object.freeze({
    label: item.label,
    value: item.value,
    ...(item.unit === undefined ? {} : { unit: item.unit }),
    ...(item.type === undefined ? {} : { type: item.type }),
    ...(item.source === undefined ? {} : { source: item.source }),
    ...(item.stageId === undefined ? {} : { stageId: item.stageId }),
    ...(item.providerId === undefined ? {} : { providerId: item.providerId }),
    ...(item.observedAt === undefined ? {} : { observedAt: item.observedAt }),
    ...(item.threshold === undefined ? {} : { threshold: item.threshold }),
    ...(item.comparison === undefined ? {} : { comparison: item.comparison }),
    ...(item.metadata === undefined ? {} : { metadata: sanitizeDiagnosticMetadata(item.metadata, policy) }),
  })));
};

const freezeRecommendations = (
  recommendations: readonly DiagnosticRecommendation[] | undefined,
  policy: DiagnosticsPolicy
): readonly DiagnosticRecommendation[] => {
  if (!policy.includeRecommendations) return Object.freeze([]);
  return Object.freeze((recommendations ?? []).filter((recommendation) => !containsForbiddenDiagnosticContent(recommendation)).slice(0, policy.maximumRecommendations).map((recommendation) => Object.freeze({
    code: recommendation.code,
    title: recommendation.title,
    description: recommendation.description,
    priority: recommendation.priority,
    category: recommendation.category,
    relatedRuleId: recommendation.relatedRuleId,
    ...(recommendation.message === undefined ? {} : { message: recommendation.message }),
    ...(recommendation.action === undefined ? {} : { action: recommendation.action }),
    ...(recommendation.metadata === undefined ? {} : { metadata: sanitizeDiagnosticMetadata(recommendation.metadata, policy) }),
  })));
};

export const createDiagnosticFromRule = (
  rule: DiagnosticRule,
  evaluation: DiagnosticRuleEvaluation,
  policy: DiagnosticsPolicy,
  executionId: ExecutionId
): Diagnostic => {
  const severity = evaluation.severity ?? rule.defaultSeverity ?? rule.severity ?? 'warning';
  const sanitizedEvidence = sanitizeEvidence(evaluation.evidence, policy);
  const fingerprint = createFingerprint({ executionId, rule, evaluation, evidence: sanitizedEvidence });
  const diagnosticId = `diag_${fingerprint}`;
  const recommendations = freezeRecommendations(evaluation.recommendations ?? [ruleRecommendation(rule, severity)], policy);
  return Object.freeze({
    id: diagnosticId,
    diagnosticId,
    ruleId: rule.id,
    ruleVersion: rule.version,
    executionId,
    fingerprint,
    category: rule.category,
    severity,
    status: normalizeStatus(severity, evaluation.status),
    title: evaluation.title ?? rule.title,
    description: evaluation.description ?? rule.description,
    ...(evaluation.summary === undefined ? {} : { summary: evaluation.summary }),
    ...(evaluation.reasonCode === undefined ? {} : { reasonCode: evaluation.reasonCode }),
    ...(evaluation.stageId === undefined ? {} : { stageId: evaluation.stageId }),
    ...(evaluation.providerId === undefined ? {} : { providerId: evaluation.providerId }),
    evidence: sanitizedEvidence,
    recommendations,
    metadata: sanitizeDiagnosticMetadata(evaluation.metadata, policy),
  });
};

const ruleRecommendation = (rule: DiagnosticRule, severity: DiagnosticSeverity): DiagnosticRecommendation => ({
  code: `${rule.id}_REVIEW`,
  title: `Review ${rule.category} diagnostics`,
  description: `Review ${rule.title.toLocaleLowerCase('en-US')}.`,
  priority: severity === 'critical' || severity === 'error' ? 'high' : 'medium',
  category: rule.category,
  relatedRuleId: rule.id,
  message: `Review ${rule.category} diagnostics for ${rule.title.toLocaleLowerCase('en-US')}.`,
});
