import { DiagnosticError } from './diagnostic-errors.js';
import { containsForbiddenDiagnosticContent, sanitizeDiagnosticMetadata } from './diagnostic-result.js';
import { DIAGNOSTIC_CATEGORIES, DIAGNOSTIC_SEVERITIES } from './diagnostics-policy.js';
import type { Diagnostic, DiagnosticSeverity, DiagnosticStatus, DiagnosticValidationIssue, DiagnosticWarning, DiagnosticsPolicy, DiagnosticsValidation } from './diagnostics.types.js';

const SEVERITIES = new Set<DiagnosticSeverity>(DIAGNOSTIC_SEVERITIES);
const STATUSES = new Set<DiagnosticStatus>(['healthy', 'warning', 'unhealthy', 'unknown']);
const RECOMMENDATION_PRIORITIES = new Set(['low', 'medium', 'high', 'urgent']);

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> => typeof value === 'object' && value !== null;

const isEvidenceValue = (value: unknown): boolean => typeof value === 'string' || typeof value === 'boolean' || typeof value === 'number' && Number.isFinite(value);

const diagnosticIdOf = (diagnostic: Diagnostic): string => diagnostic.diagnosticId ?? diagnostic.id ?? 'unknown';

export const createDiagnosticWarning = (warning: DiagnosticWarning): DiagnosticWarning => Object.freeze(warning);

export const createDiagnosticsValidation = (details: {
  readonly errors?: readonly DiagnosticValidationIssue[];
  readonly warnings?: readonly DiagnosticWarning[];
  readonly checkedRules?: readonly string[];
  readonly matchedRules?: readonly string[];
  readonly skippedRules?: readonly string[];
  readonly failedRules?: readonly string[];
  readonly omittedDiagnostics?: number;
  readonly unsafeEvidenceCount?: number;
  readonly duplicateCount?: number;
} = {}): DiagnosticsValidation => Object.freeze({
  valid: (details.errors ?? []).length === 0,
  errors: Object.freeze([...(details.errors ?? [])]),
  warnings: Object.freeze([...(details.warnings ?? [])]),
  checkedRules: Object.freeze([...(details.checkedRules ?? [])]),
  matchedRules: Object.freeze([...(details.matchedRules ?? [])]),
  skippedRules: Object.freeze([...(details.skippedRules ?? [])]),
  failedRules: Object.freeze([...(details.failedRules ?? [])]),
  omittedDiagnostics: details.omittedDiagnostics ?? 0,
  unsafeEvidenceCount: details.unsafeEvidenceCount ?? 0,
  duplicateCount: details.duplicateCount ?? 0,
});

export const assertDiagnosticsInput = (input: unknown): void => {
  if (typeof input !== 'object' || input === null) {
    throw new DiagnosticError({ code: 'DIAGNOSTICS_INPUT_INVALID', message: 'Diagnostics build input must be an object.' });
  }
  const record = input as { readonly timeline?: unknown; readonly metrics?: unknown };
  if (typeof record.timeline !== 'object' || record.timeline === null || !('executionId' in record.timeline)) {
    throw new DiagnosticError({ code: 'DIAGNOSTICS_TIMELINE_REQUIRED', message: 'Diagnostics build input requires a TimelineSnapshot.' });
  }
  if (typeof record.metrics !== 'object' || record.metrics === null || !('executionId' in record.metrics)) {
    throw new DiagnosticError({ code: 'DIAGNOSTICS_METRICS_REQUIRED', message: 'Diagnostics build input requires a MetricsSnapshot.' });
  }
};

const createUnsafeIssue = (diagnostic: Diagnostic, message: string): DiagnosticValidationIssue => ({
  code: 'DIAGNOSTICS_UNSAFE_CONTENT',
  message,
  diagnosticId: diagnosticIdOf(diagnostic),
  ruleId: diagnostic.ruleId,
  category: diagnostic.category,
});

export const validateDiagnostics = (diagnostics: readonly Diagnostic[], policy: DiagnosticsPolicy): DiagnosticsValidation => {
  const errors: DiagnosticValidationIssue[] = [];
  const warnings: DiagnosticWarning[] = [];
  const seenDiagnosticIds = new Set<string>();
  const seenFingerprints = new Set<string>();
  let unsafeEvidenceCount = 0;
  let duplicateCount = 0;
  for (const diagnostic of diagnostics) {
    const diagnosticId = diagnosticIdOf(diagnostic);
    if (seenDiagnosticIds.has(diagnosticId) || seenFingerprints.has(diagnostic.fingerprint)) {
      duplicateCount += 1;
      errors.push({ code: 'DIAGNOSTICS_DUPLICATE_DIAGNOSTIC', message: `Duplicate diagnostic '${diagnosticId}'.`, diagnosticId, ruleId: diagnostic.ruleId, category: diagnostic.category });
    }
    seenDiagnosticIds.add(diagnosticId);
    seenFingerprints.add(diagnostic.fingerprint);
    if (!DIAGNOSTIC_CATEGORIES.includes(diagnostic.category)) {
      errors.push({ code: 'DIAGNOSTICS_CATEGORY_INVALID', message: `Diagnostic '${diagnosticId}' has an invalid category.`, diagnosticId, ruleId: diagnostic.ruleId });
    }
    if (!SEVERITIES.has(diagnostic.severity)) {
      errors.push({ code: 'DIAGNOSTICS_SEVERITY_INVALID', message: `Diagnostic '${diagnosticId}' has an invalid severity.`, diagnosticId, ruleId: diagnostic.ruleId, category: diagnostic.category });
    }
    if (!STATUSES.has(diagnostic.status)) {
      errors.push({ code: 'DIAGNOSTICS_STATUS_INVALID', message: `Diagnostic '${diagnosticId}' has an invalid status.`, diagnosticId, ruleId: diagnostic.ruleId, category: diagnostic.category });
    }
    if (containsForbiddenDiagnosticContent(diagnostic.title) || containsForbiddenDiagnosticContent(diagnostic.description) || containsForbiddenDiagnosticContent(diagnostic.summary)) {
      errors.push(createUnsafeIssue(diagnostic, `Diagnostic '${diagnosticId}' contains forbidden content.`));
    }
    if (!Array.isArray(diagnostic.evidence)) {
      errors.push({ code: 'DIAGNOSTICS_EVIDENCE_INVALID', message: `Diagnostic '${diagnosticId}' evidence must be an array.`, diagnosticId, ruleId: diagnostic.ruleId, category: diagnostic.category });
    }
    for (const item of Array.isArray(diagnostic.evidence) ? diagnostic.evidence as readonly unknown[] : []) {
      if (!isRecord(item) || typeof item.label !== 'string' || !isEvidenceValue(item.value)) {
        errors.push({ code: 'DIAGNOSTICS_EVIDENCE_INVALID', message: `Diagnostic '${diagnosticId}' contains invalid evidence.`, diagnosticId, ruleId: diagnostic.ruleId, category: diagnostic.category });
        continue;
      }
      if (containsForbiddenDiagnosticContent(item)) {
        unsafeEvidenceCount += 1;
        const warning = createDiagnosticWarning({ code: 'DIAGNOSTICS_EVIDENCE_UNSAFE', message: `Diagnostic '${diagnosticId}' contains unsafe evidence.`, diagnosticId, ruleId: diagnostic.ruleId, category: diagnostic.category });
        if (policy.invalidEvidenceMode === 'reject') {
          errors.push({ code: warning.code, message: warning.message, diagnosticId, ruleId: diagnostic.ruleId, category: diagnostic.category });
        } else if (policy.invalidEvidenceMode === 'warn') {
          warnings.push(warning);
        }
      }
    }
    if (!Array.isArray(diagnostic.recommendations)) {
      errors.push({ code: 'DIAGNOSTICS_RECOMMENDATION_INVALID', message: `Diagnostic '${diagnosticId}' recommendations must be an array.`, diagnosticId, ruleId: diagnostic.ruleId, category: diagnostic.category });
    }
    for (const recommendation of Array.isArray(diagnostic.recommendations) ? diagnostic.recommendations as readonly unknown[] : []) {
      if (!isRecord(recommendation) || typeof recommendation.code !== 'string' || typeof recommendation.title !== 'string' || typeof recommendation.description !== 'string' || !RECOMMENDATION_PRIORITIES.has(String(recommendation.priority))) {
        errors.push({ code: 'DIAGNOSTICS_RECOMMENDATION_INVALID', message: `Diagnostic '${diagnosticId}' contains invalid recommendation.`, diagnosticId, ruleId: diagnostic.ruleId, category: diagnostic.category });
        continue;
      }
      if (containsForbiddenDiagnosticContent(recommendation)) {
        const warning = createDiagnosticWarning({ code: 'DIAGNOSTICS_RECOMMENDATION_UNSAFE', message: `Diagnostic '${diagnosticId}' contains unsafe recommendation content.`, diagnosticId, ruleId: diagnostic.ruleId, category: diagnostic.category });
        if (policy.invalidEvidenceMode === 'reject') {
          errors.push({ code: warning.code, message: warning.message, diagnosticId, ruleId: diagnostic.ruleId, category: diagnostic.category });
        } else if (policy.invalidEvidenceMode === 'warn') {
          warnings.push(warning);
        }
      }
    }
    if (Array.isArray(diagnostic.evidence) && diagnostic.evidence.length > policy.maximumEvidenceEntries) {
      warnings.push(createDiagnosticWarning({ code: 'DIAGNOSTICS_LIMIT_REACHED', message: `Diagnostic '${diagnosticId}' exceeded the evidence limit.`, diagnosticId, ruleId: diagnostic.ruleId, category: diagnostic.category }));
    }
    sanitizeDiagnosticMetadata(isRecord(diagnostic.metadata) ? diagnostic.metadata : undefined, policy);
  }
  return createDiagnosticsValidation({ errors, warnings, unsafeEvidenceCount, duplicateCount });
};
