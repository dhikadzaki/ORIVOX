import { DiagnosticError } from './diagnostic-errors.js';
import type { DiagnosticCategory, DiagnosticSeverity, DiagnosticsPolicy, DiagnosticsPolicyMode, DiagnosticsThresholds, DuplicateDiagnosticMode } from './diagnostics.types.js';

export const DIAGNOSTIC_CATEGORIES: readonly DiagnosticCategory[] = Object.freeze([
  'lifecycle',
  'performance',
  'provider',
  'token',
  'safety',
  'confidence',
  'retry',
  'fallback',
  'general',
]);

export const DIAGNOSTIC_SEVERITIES: readonly DiagnosticSeverity[] = Object.freeze(['info', 'warning', 'error', 'critical']);

export const DIAGNOSTIC_SEVERITY_RANK: Readonly<Record<DiagnosticSeverity, number>> = Object.freeze({
  info: 0,
  warning: 1,
  error: 2,
  critical: 3,
});

export const DEFAULT_DIAGNOSTICS_THRESHOLDS: DiagnosticsThresholds = Object.freeze({
  slowExecutionWarningMs: 30_000,
  slowExecutionErrorMs: 120_000,
  slowStageWarningMs: 10_000,
  slowStageErrorMs: 60_000,
  providerLatencyWarningMs: 10_000,
  providerLatencyErrorMs: 60_000,
  lowConfidenceWarning: 0.5,
  lowConfidenceCritical: 0.25,
  highRetryWarning: 2,
  highRetryError: 5,
  highWarningDensity: 3,
  highTokenUsageWarning: 16_000,
  highTokenUsageError: 64_000,
  fallbackActivationWarning: 1,
});

export const DEFAULT_DIAGNOSTICS_POLICY: DiagnosticsPolicy = Object.freeze({
  enabledCategories: DIAGNOSTIC_CATEGORIES,
  disabledRules: Object.freeze([]),
  enabledRules: Object.freeze([]),
  strictInputValidation: true,
  allowPartialMetrics: true,
  allowIncompleteTimeline: true,
  unknownMetricMode: 'warn',
  inconsistentSourceMode: 'warn',
  duplicateDiagnosticMode: 'keep-highest-severity',
  invalidEvidenceMode: 'warn',
  minimumSeverity: 'info',
  thresholds: DEFAULT_DIAGNOSTICS_THRESHOLDS,
  includeInfo: false,
  includeHealthy: false,
  includeInformationalFindings: false,
  includeHealthyFindings: false,
  includeRecommendations: true,
  includeEvidence: true,
  maximumDiagnostics: 128,
  maximumWarnings: 128,
  maximumRecommendations: 12,
  maximumEvidenceEntries: 12,
  maximumEvidenceItems: 12,
  maximumMetadataKeys: 16,
  maximumMetadataDepth: 4,
  freezeOutput: true,
  slowExecutionMs: DEFAULT_DIAGNOSTICS_THRESHOLDS.slowExecutionWarningMs,
  slowStageMs: DEFAULT_DIAGNOSTICS_THRESHOLDS.slowStageWarningMs,
  lowConfidenceThreshold: DEFAULT_DIAGNOSTICS_THRESHOLDS.lowConfidenceWarning,
  highRetryThreshold: DEFAULT_DIAGNOSTICS_THRESHOLDS.highRetryWarning,
  highWarningThreshold: DEFAULT_DIAGNOSTICS_THRESHOLDS.highWarningDensity,
});

function assertBoolean(value: unknown, name: string): void {
  if (typeof value !== 'boolean') {
    throw new DiagnosticError({ code: 'DIAGNOSTICS_CONFIGURATION_ERROR', message: `${name} must be a boolean.` });
  }
}

function assertStringArray(value: readonly unknown[], name: string): void {
  for (const item of value) {
    if (typeof item !== 'string' || item.length === 0) {
      throw new DiagnosticError({ code: 'DIAGNOSTICS_CONFIGURATION_ERROR', message: `${name} must only contain non-empty strings.` });
    }
  }
}

function assertNonNegativeNumber(value: unknown, name: string): asserts value is number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new DiagnosticError({ code: 'DIAGNOSTICS_CONFIGURATION_ERROR', message: `${name} must be a finite non-negative number.` });
  }
}

function assertProbability(value: unknown, name: string): void {
  assertNonNegativeNumber(value, name);
  if (value > 1) {
    throw new DiagnosticError({ code: 'DIAGNOSTICS_CONFIGURATION_ERROR', message: `${name} must not exceed 1.` });
  }
}

function assertPositiveInteger(value: unknown, name: string, max: number): void {
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0 || value > max) {
    throw new DiagnosticError({ code: 'DIAGNOSTICS_CONFIGURATION_ERROR', message: `${name} must be an integer between 1 and ${max}.` });
  }
}

function assertEnum<T extends string>(value: unknown, name: string, allowed: readonly T[]): asserts value is T {
  if (typeof value !== 'string' || !allowed.includes(value as T)) {
    throw new DiagnosticError({ code: 'DIAGNOSTICS_CONFIGURATION_ERROR', message: `${name} must be one of ${allowed.join(', ')}.` });
  }
}

function assertCategoryArray(value: readonly DiagnosticCategory[], name: string): void {
  for (const category of value) {
    assertEnum(category, name, DIAGNOSTIC_CATEGORIES);
  }
}

function assertMode(value: DiagnosticsPolicyMode, name: string): void {
  assertEnum(value, name, ['reject', 'warn', 'omit']);
}

function assertDuplicateMode(value: DuplicateDiagnosticMode): void {
  assertEnum(value, 'duplicateDiagnosticMode', ['reject', 'keep-first', 'keep-highest-severity', 'merge-safe-evidence']);
}

const resolveThresholds = (input: Partial<DiagnosticsPolicy>): DiagnosticsThresholds => {
  const thresholds: DiagnosticsThresholds = Object.freeze({
    ...DEFAULT_DIAGNOSTICS_THRESHOLDS,
    ...(input.thresholds ?? {}),
    ...(input.slowExecutionMs === undefined ? {} : { slowExecutionWarningMs: input.slowExecutionMs }),
    ...(input.slowStageMs === undefined ? {} : { slowStageWarningMs: input.slowStageMs }),
    ...(input.lowConfidenceThreshold === undefined ? {} : { lowConfidenceWarning: input.lowConfidenceThreshold }),
    ...(input.highRetryThreshold === undefined ? {} : { highRetryWarning: input.highRetryThreshold }),
    ...(input.highWarningThreshold === undefined ? {} : { highWarningDensity: input.highWarningThreshold }),
  });
  assertNonNegativeNumber(thresholds.slowExecutionWarningMs, 'thresholds.slowExecutionWarningMs');
  assertNonNegativeNumber(thresholds.slowExecutionErrorMs, 'thresholds.slowExecutionErrorMs');
  assertNonNegativeNumber(thresholds.slowStageWarningMs, 'thresholds.slowStageWarningMs');
  assertNonNegativeNumber(thresholds.slowStageErrorMs, 'thresholds.slowStageErrorMs');
  assertNonNegativeNumber(thresholds.providerLatencyWarningMs, 'thresholds.providerLatencyWarningMs');
  assertNonNegativeNumber(thresholds.providerLatencyErrorMs, 'thresholds.providerLatencyErrorMs');
  assertProbability(thresholds.lowConfidenceWarning, 'thresholds.lowConfidenceWarning');
  assertProbability(thresholds.lowConfidenceCritical, 'thresholds.lowConfidenceCritical');
  assertPositiveInteger(thresholds.highRetryWarning, 'thresholds.highRetryWarning', 1_000);
  assertPositiveInteger(thresholds.highRetryError, 'thresholds.highRetryError', 1_000);
  assertPositiveInteger(thresholds.highWarningDensity, 'thresholds.highWarningDensity', 10_000);
  assertPositiveInteger(thresholds.highTokenUsageWarning, 'thresholds.highTokenUsageWarning', 1_000_000_000);
  assertPositiveInteger(thresholds.highTokenUsageError, 'thresholds.highTokenUsageError', 1_000_000_000);
  assertPositiveInteger(thresholds.fallbackActivationWarning, 'thresholds.fallbackActivationWarning', 1_000);
  return thresholds;
};

export const compareDiagnosticSeverity = (left: DiagnosticSeverity, right: DiagnosticSeverity): number => DIAGNOSTIC_SEVERITY_RANK[left] - DIAGNOSTIC_SEVERITY_RANK[right];

export const meetsMinimumSeverity = (severity: DiagnosticSeverity, minimumSeverity: DiagnosticSeverity): boolean => compareDiagnosticSeverity(severity, minimumSeverity) >= 0;

export const resolveDiagnosticsPolicy = (input: Partial<DiagnosticsPolicy> = {}): DiagnosticsPolicy => {
  const thresholds = resolveThresholds(input);
  const maximumEvidenceEntries = input.maximumEvidenceEntries ?? input.maximumEvidenceItems ?? DEFAULT_DIAGNOSTICS_POLICY.maximumEvidenceEntries;
  const policy = Object.freeze({
    ...DEFAULT_DIAGNOSTICS_POLICY,
    ...input,
    enabledCategories: Object.freeze([...(input.enabledCategories ?? DEFAULT_DIAGNOSTICS_POLICY.enabledCategories)]),
    disabledRules: Object.freeze([...(input.disabledRules ?? DEFAULT_DIAGNOSTICS_POLICY.disabledRules)]),
    enabledRules: Object.freeze([...(input.enabledRules ?? DEFAULT_DIAGNOSTICS_POLICY.enabledRules)]),
    thresholds,
    maximumEvidenceEntries,
    maximumEvidenceItems: maximumEvidenceEntries,
    slowExecutionMs: thresholds.slowExecutionWarningMs,
    slowStageMs: thresholds.slowStageWarningMs,
    lowConfidenceThreshold: thresholds.lowConfidenceWarning,
    highRetryThreshold: thresholds.highRetryWarning,
    highWarningThreshold: thresholds.highWarningDensity,
  });
  assertCategoryArray(policy.enabledCategories, 'enabledCategories');
  assertStringArray(policy.disabledRules, 'disabledRules');
  assertStringArray(policy.enabledRules, 'enabledRules');
  assertBoolean(policy.strictInputValidation, 'strictInputValidation');
  assertBoolean(policy.allowPartialMetrics, 'allowPartialMetrics');
  assertBoolean(policy.allowIncompleteTimeline, 'allowIncompleteTimeline');
  assertMode(policy.unknownMetricMode, 'unknownMetricMode');
  assertMode(policy.inconsistentSourceMode, 'inconsistentSourceMode');
  assertDuplicateMode(policy.duplicateDiagnosticMode);
  assertMode(policy.invalidEvidenceMode, 'invalidEvidenceMode');
  assertEnum(policy.minimumSeverity, 'minimumSeverity', DIAGNOSTIC_SEVERITIES);
  assertBoolean(policy.includeInfo, 'includeInfo');
  assertBoolean(policy.includeHealthy, 'includeHealthy');
  assertBoolean(policy.includeInformationalFindings, 'includeInformationalFindings');
  assertBoolean(policy.includeHealthyFindings, 'includeHealthyFindings');
  assertBoolean(policy.includeRecommendations, 'includeRecommendations');
  assertBoolean(policy.includeEvidence, 'includeEvidence');
  assertPositiveInteger(policy.maximumDiagnostics, 'maximumDiagnostics', 10_000);
  assertPositiveInteger(policy.maximumWarnings, 'maximumWarnings', 10_000);
  assertPositiveInteger(policy.maximumRecommendations, 'maximumRecommendations', 1_000);
  assertPositiveInteger(policy.maximumEvidenceEntries, 'maximumEvidenceEntries', 1_000);
  assertPositiveInteger(policy.maximumEvidenceItems, 'maximumEvidenceItems', 1_000);
  assertPositiveInteger(policy.maximumMetadataKeys, 'maximumMetadataKeys', 256);
  assertPositiveInteger(policy.maximumMetadataDepth, 'maximumMetadataDepth', 16);
  assertBoolean(policy.freezeOutput, 'freezeOutput');
  return policy;
};
