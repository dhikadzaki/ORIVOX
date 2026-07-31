import type { ExecutionId, TimelineSafeMetadata, TimelineSnapshot } from '../timeline/index.js';
import type { MetricsSnapshot } from '../metrics/index.js';

export type DiagnosticCategory =
  | 'lifecycle'
  | 'performance'
  | 'provider'
  | 'token'
  | 'safety'
  | 'confidence'
  | 'retry'
  | 'fallback'
  | 'general';

export type DiagnosticSeverity = 'info' | 'warning' | 'error' | 'critical';

export type DiagnosticStatus = 'healthy' | 'warning' | 'unhealthy' | 'unknown';

export type DiagnosticsPolicyMode = 'reject' | 'warn' | 'omit';

export type DuplicateDiagnosticMode = 'reject' | 'keep-first' | 'keep-highest-severity' | 'merge-safe-evidence';

export type DiagnosticEvidenceSource = 'timeline' | 'metrics' | 'rule' | 'derived';

export type DiagnosticComparison = 'gt' | 'gte' | 'lt' | 'lte' | 'eq' | 'neq';

export type DiagnosticRecommendationPriority = 'low' | 'medium' | 'high' | 'urgent';

export type DiagnosticSafeMetadata = TimelineSafeMetadata;

export interface DiagnosticEvidence {
  readonly label: string;
  readonly value: string | number | boolean;
  readonly unit?: string;
  readonly type?: string;
  readonly source?: DiagnosticEvidenceSource;
  readonly stageId?: string;
  readonly providerId?: string;
  readonly observedAt?: string;
  readonly threshold?: number;
  readonly comparison?: DiagnosticComparison;
  readonly metadata?: DiagnosticSafeMetadata;
}

export interface DiagnosticRecommendation {
  readonly code: string;
  readonly title: string;
  readonly description: string;
  readonly priority: DiagnosticRecommendationPriority;
  readonly category: DiagnosticCategory;
  readonly relatedRuleId: string;
  readonly message?: string;
  readonly action?: string;
  readonly metadata?: DiagnosticSafeMetadata;
}

export interface Diagnostic {
  readonly id: string;
  readonly diagnosticId: string;
  readonly ruleId: string;
  readonly ruleVersion: string;
  readonly executionId: ExecutionId;
  readonly fingerprint: string;
  readonly category: DiagnosticCategory;
  readonly severity: DiagnosticSeverity;
  readonly status: DiagnosticStatus;
  readonly title: string;
  readonly description: string;
  readonly summary?: string;
  readonly reasonCode?: string;
  readonly stageId?: string;
  readonly providerId?: string;
  readonly evidence: readonly DiagnosticEvidence[];
  readonly recommendations: readonly DiagnosticRecommendation[];
  readonly metadata: DiagnosticSafeMetadata;
}

export interface DiagnosticsSummary {
  readonly total: number;
  readonly info: number;
  readonly warnings: number;
  readonly errors: number;
  readonly critical: number;
  readonly byCategory: Readonly<Record<DiagnosticCategory, number>>;
  readonly byStatus: Readonly<Record<DiagnosticStatus, number>>;
  readonly highestSeverity?: DiagnosticSeverity;
  readonly status: DiagnosticStatus;
  readonly partial: boolean;
}

export type DiagnosticWarningCode =
  | 'DIAGNOSTICS_TIMELINE_INVALID'
  | 'DIAGNOSTICS_TIMELINE_INCOMPLETE'
  | 'DIAGNOSTICS_METRICS_INVALID'
  | 'DIAGNOSTICS_METRICS_PARTIAL'
  | 'DIAGNOSTICS_METRICS_UNAVAILABLE'
  | 'DIAGNOSTICS_SOURCE_INCONSISTENT'
  | 'DIAGNOSTICS_EXECUTION_ID_MISMATCH'
  | 'DIAGNOSTICS_DUPLICATE_DIAGNOSTIC'
  | 'DIAGNOSTICS_RULE_INVALID'
  | 'DIAGNOSTICS_RULE_FAILED'
  | 'DIAGNOSTICS_EVIDENCE_UNSAFE'
  | 'DIAGNOSTICS_RECOMMENDATION_UNSAFE'
  | 'DIAGNOSTICS_LIMIT_REACHED';

export interface DiagnosticWarning {
  readonly code: DiagnosticWarningCode;
  readonly message: string;
  readonly executionId?: ExecutionId;
  readonly category?: DiagnosticCategory;
  readonly diagnosticId?: string;
  readonly ruleId?: string;
  readonly metadata?: DiagnosticSafeMetadata;
}

export interface DiagnosticValidationIssue {
  readonly code: string;
  readonly message: string;
  readonly executionId?: ExecutionId;
  readonly category?: DiagnosticCategory;
  readonly diagnosticId?: string;
  readonly ruleId?: string;
  readonly metadata?: DiagnosticSafeMetadata;
}

export interface DiagnosticsValidation {
  readonly valid: boolean;
  readonly errors: readonly DiagnosticValidationIssue[];
  readonly warnings: readonly DiagnosticWarning[];
  readonly checkedRules: readonly string[];
  readonly matchedRules: readonly string[];
  readonly skippedRules: readonly string[];
  readonly failedRules: readonly string[];
  readonly omittedDiagnostics: number;
  readonly unsafeEvidenceCount: number;
  readonly duplicateCount: number;
}

export interface DiagnosticsSnapshot {
  readonly executionId: ExecutionId;
  readonly status: DiagnosticStatus;
  readonly summary: DiagnosticsSummary;
  readonly diagnostics: readonly Diagnostic[];
  readonly warnings: readonly DiagnosticWarning[];
  readonly validation: DiagnosticsValidation;
  readonly metadata: DiagnosticSafeMetadata;
  readonly createdAt: string;
  readonly schemaVersion: string;
}

export interface DiagnosticsThresholds {
  readonly slowExecutionWarningMs: number;
  readonly slowExecutionErrorMs: number;
  readonly slowStageWarningMs: number;
  readonly slowStageErrorMs: number;
  readonly providerLatencyWarningMs: number;
  readonly providerLatencyErrorMs: number;
  readonly lowConfidenceWarning: number;
  readonly lowConfidenceCritical: number;
  readonly highRetryWarning: number;
  readonly highRetryError: number;
  readonly highWarningDensity: number;
  readonly highTokenUsageWarning: number;
  readonly highTokenUsageError: number;
  readonly fallbackActivationWarning: number;
}

export interface DiagnosticsPolicy {
  readonly enabledCategories: readonly DiagnosticCategory[];
  readonly disabledRules: readonly string[];
  readonly enabledRules: readonly string[];
  readonly strictInputValidation: boolean;
  readonly allowPartialMetrics: boolean;
  readonly allowIncompleteTimeline: boolean;
  readonly unknownMetricMode: DiagnosticsPolicyMode;
  readonly inconsistentSourceMode: DiagnosticsPolicyMode;
  readonly duplicateDiagnosticMode: DuplicateDiagnosticMode;
  readonly invalidEvidenceMode: DiagnosticsPolicyMode;
  readonly minimumSeverity: DiagnosticSeverity;
  readonly thresholds: DiagnosticsThresholds;
  readonly includeInfo: boolean;
  readonly includeHealthy: boolean;
  readonly includeInformationalFindings: boolean;
  readonly includeHealthyFindings: boolean;
  readonly includeRecommendations: boolean;
  readonly includeEvidence: boolean;
  readonly maximumDiagnostics: number;
  readonly maximumWarnings: number;
  readonly maximumRecommendations: number;
  readonly maximumEvidenceEntries: number;
  readonly maximumEvidenceItems: number;
  readonly maximumMetadataKeys: number;
  readonly maximumMetadataDepth: number;
  readonly freezeOutput: boolean;
  readonly slowExecutionMs: number;
  readonly slowStageMs: number;
  readonly lowConfidenceThreshold: number;
  readonly highRetryThreshold: number;
  readonly highWarningThreshold: number;
}

export interface DiagnosticsBuildInput {
  readonly timeline: TimelineSnapshot;
  readonly metrics: MetricsSnapshot;
  readonly policy?: Partial<DiagnosticsPolicy>;
  readonly rules?: readonly DiagnosticRule[];
  readonly metadata?: DiagnosticSafeMetadata;
  readonly createdAt?: string;
  readonly clock?: DiagnosticsClock;
}

export interface DiagnosticsResult {
  readonly diagnostics: DiagnosticsSnapshot;
  readonly validation: DiagnosticsValidation;
  readonly warnings: readonly DiagnosticWarning[];
}

export type DiagnosticRuleRequiredInput = 'timeline' | 'metrics';

export interface DiagnosticRuleContext {
  readonly timeline: TimelineSnapshot;
  readonly metrics: MetricsSnapshot;
  readonly policy: DiagnosticsPolicy;
}

export interface DiagnosticRuleEvaluation {
  readonly matched?: boolean;
  readonly status: DiagnosticStatus;
  readonly severity?: DiagnosticSeverity;
  readonly title?: string;
  readonly description?: string;
  readonly summary?: string;
  readonly reasonCode?: string;
  readonly stageId?: string;
  readonly providerId?: string;
  readonly evidence?: readonly DiagnosticEvidence[];
  readonly recommendations?: readonly DiagnosticRecommendation[];
  readonly metadata?: DiagnosticSafeMetadata;
}

export type DiagnosticRuleEvaluationResult = DiagnosticRuleEvaluation | readonly DiagnosticRuleEvaluation[] | null;

export interface DiagnosticRule {
  readonly id: string;
  readonly version: string;
  readonly category: DiagnosticCategory;
  readonly title: string;
  readonly description: string;
  readonly defaultSeverity: DiagnosticSeverity;
  readonly requiredInputs: readonly DiagnosticRuleRequiredInput[];
  readonly tags?: readonly string[];
  readonly enabledByDefault?: boolean;
  readonly severity?: DiagnosticSeverity;
  evaluate(context: DiagnosticRuleContext): DiagnosticRuleEvaluationResult;
}

export interface DiagnosticRuleRegistry {
  register(rule: DiagnosticRule): DiagnosticRuleRegistry;
  get(ruleId: string): DiagnosticRule | undefined;
  has(ruleId: string): boolean;
  list(): readonly DiagnosticRule[];
  resolve(policy: DiagnosticsPolicy): readonly DiagnosticRule[];
}

export interface DiagnosticsBuilder {
  build(input: DiagnosticsBuildInput): DiagnosticsResult;
}

export interface DiagnosticsClock {
  now(): Date;
}

export interface DiagnosticsServiceDependencies {
  readonly builder?: DiagnosticsBuilder;
  readonly clock?: DiagnosticsClock;
  readonly defaultPolicy?: Partial<DiagnosticsPolicy>;
  readonly rules?: readonly DiagnosticRule[];
}

export interface DiagnosticsBuildOptions {
  readonly policy?: Partial<DiagnosticsPolicy>;
  readonly rules?: readonly DiagnosticRule[];
  readonly metadata?: DiagnosticSafeMetadata;
  readonly createdAt?: string;
}

export interface DiagnosticsService {
  build(input: DiagnosticsBuildInput): DiagnosticsResult;
  build(timeline: TimelineSnapshot, metrics: MetricsSnapshot, options?: DiagnosticsBuildOptions): DiagnosticsResult;
}
