import type { ObservabilityEvent } from '../events/index.js';
import type { ExecutionId, TimelineSafeMetadata, TimelineService, TimelineSnapshot } from '../timeline/index.js';

export type MetricStatus = 'complete' | 'complete-with-warnings' | 'partial' | 'unavailable' | 'invalid';
export type MetricAvailability = 'available' | 'unavailable' | 'not-applicable' | 'omitted' | 'invalid';
export type MetricCategory = 'execution' | 'stage' | 'provider' | 'token' | 'safety' | 'confidence' | 'retry' | 'fallback';
export type TokenAvailability = MetricAvailability;
export type MetricsSafeMetadata = TimelineSafeMetadata;

export interface MetricsBuildInput {
  readonly timeline: TimelineSnapshot;
  readonly events?: readonly ObservabilityEvent[];
  readonly policy?: Partial<MetricsPolicy>;
  readonly metadata?: MetricsSafeMetadata;
  readonly createdAt?: string;
}

export interface ExecutionMetrics {
  readonly availability: MetricAvailability;
  readonly executionId: ExecutionId;
  readonly executionStatus: string;
  readonly executionMode?: string;
  readonly startedAt?: string;
  readonly completedAt?: string;
  readonly durationMs?: number;
  readonly totalStages: number;
  readonly completedStages: number;
  readonly completedWithWarningsStages: number;
  readonly failedStages: number;
  readonly skippedStages: number;
  readonly cancelledStages: number;
  readonly timedOutStages: number;
  readonly incompleteStages: number;
  readonly warningCount: number;
  readonly errorCount: number;
  readonly fallbackActivated: boolean;
  readonly cancelled: boolean;
  readonly timedOut: boolean;
  readonly terminal: boolean;
  readonly complete: boolean;
}

export interface StageMetrics {
  readonly stageId: string;
  readonly stageName: string;
  readonly occurrence: number;
  readonly canonicalOrder?: number;
  readonly status: string;
  readonly availability: MetricAvailability;
  readonly durationMs?: number;
  readonly startedAt?: string;
  readonly completedAt?: string;
  readonly retryCount: number;
  readonly warningCount: number;
  readonly failureCount: number;
  readonly skipped: boolean;
  readonly skipReason?: string;
  readonly failureCode?: string;
  readonly incomplete: boolean;
  readonly metadata: TimelineSafeMetadata;
}

export interface ProviderMetrics {
  readonly availability: MetricAvailability;
  readonly providerId?: string;
  readonly modelId?: string;
  readonly resolved: boolean;
  readonly executed: boolean;
  readonly latencyMs?: number;
  readonly retryCount: number;
  readonly timedOut: boolean;
  readonly failed: boolean;
  readonly finishReason?: string;
  readonly requestId?: string;
  readonly warningCount: number;
  readonly failureCode?: string;
  readonly success: boolean;
  readonly status: MetricStatus;
  readonly metadata: TimelineSafeMetadata;
}

export interface TokenMetrics {
  readonly availability: TokenAvailability;
  readonly inputTokens?: number;
  readonly outputTokens?: number;
  readonly cachedTokens?: number;
  readonly cachedInputTokens?: number;
  readonly cachedOutputTokens?: number;
  readonly reasoningTokens?: number;
  readonly totalTokens?: number;
  readonly providerReported: boolean;
  readonly calculatedTotal?: number;
  readonly consistency: 'consistent' | 'inconsistent' | 'unknown' | 'not-applicable';
  readonly metadata: TimelineSafeMetadata;
}

export interface SafetyMetrics {
  readonly availability: MetricAvailability;
  readonly preflightStatus?: string;
  readonly postflightStatus?: string;
  readonly preflightExecuted: boolean;
  readonly postflightExecuted: boolean;
  readonly warningCount: number;
  readonly reviewRequiredCount: number;
  readonly rejectionCount: number;
  readonly rejected: boolean;
  readonly highestDisposition?: string;
  readonly failureCode?: string;
  readonly summary: TimelineSafeMetadata;
}

export interface ConfidenceMetrics {
  readonly availability: MetricAvailability;
  readonly score?: number;
  readonly label?: string;
  readonly confidenceScore?: number;
  readonly confidenceLabel?: string;
  readonly factorCount: number;
  readonly positiveFactorCount?: number;
  readonly negativeFactorCount?: number;
  readonly overrideCount: number;
  readonly capApplied: boolean;
  readonly floorApplied?: boolean;
  readonly explanationAvailable: boolean;
  readonly warningCount: number;
  readonly summary: TimelineSafeMetadata;
}

export interface RetryMetrics {
  readonly availability: MetricAvailability;
  readonly totalRetryCount: number;
  readonly providerRetryCount: number;
  readonly parserRecoveryCount: number;
  readonly safetyRetryCount?: number;
  readonly enrichmentRetryCount?: number;
  readonly successfulRetryCount: number;
  readonly failedRetryCount: number;
  readonly retryExhausted: boolean;
  readonly retryableFailureObserved: boolean;
  readonly providerRetries: number;
  readonly parserRecoveries: number;
  readonly retryCount: number;
  readonly retrySuccess: boolean;
  readonly retryFailure: boolean;
  readonly summary: TimelineSafeMetadata;
}

export interface FallbackMetrics {
  readonly availability: MetricAvailability;
  readonly activated: boolean;
  readonly activationCount: number;
  readonly firstActivatedAt?: string;
  readonly reasonCode?: string;
  readonly reason?: string;
  readonly failedStage?: string;
  readonly degradedMode?: string;
  readonly retryable?: boolean;
  readonly completedAfterFallback: boolean;
  readonly terminalStatus?: string;
  readonly warningCount: number;
  readonly summary: TimelineSafeMetadata;
}

export type MetricWarningCode =
  | 'METRICS_TIMELINE_INVALID'
  | 'METRICS_TIMELINE_INCOMPLETE'
  | 'METRICS_EVENT_EXECUTION_MISMATCH'
  | 'METRICS_EVENT_UNAVAILABLE'
  | 'METRICS_TOKEN_USAGE_UNAVAILABLE'
  | 'METRICS_SOURCE_INCONSISTENT'
  | 'METRICS_DURATION_INVALID'
  | 'METRICS_STAGE_UNKNOWN'
  | 'METRICS_STAGE_INCOMPLETE'
  | 'METRICS_STAGE_COUNT_INCONSISTENT'
  | 'METRICS_PROVIDER_DATA_INCOMPLETE'
  | 'METRICS_PROVIDER_LATENCY_INCONSISTENT'
  | 'METRICS_TOKEN_TOTAL_INCONSISTENT'
  | 'METRICS_TOKEN_VALUE_INVALID'
  | 'METRICS_SAFETY_DATA_INCOMPLETE'
  | 'METRICS_CONFIDENCE_INVALID'
  | 'METRICS_RETRY_DATA_INCOMPLETE'
  | 'METRICS_RETRY_DUPLICATE'
  | 'METRICS_FALLBACK_INCONSISTENT'
  | 'METRICS_UNKNOWN_EVENT'
  | 'METRICS_CATEGORY_OMITTED'
  | 'METRICS_DURATION_UNAVAILABLE'
  | 'METRICS_PROVIDER_UNAVAILABLE'
  | 'METRICS_SAFETY_UNAVAILABLE'
  | 'METRICS_CONFIDENCE_UNAVAILABLE'
  | 'METRICS_LIMIT_REACHED';

export interface MetricWarning {
  readonly code: MetricWarningCode;
  readonly message: string;
  readonly executionId?: ExecutionId;
  readonly category?: MetricCategory;
  readonly stageId?: string;
  readonly eventId?: string;
  readonly metadata?: TimelineSafeMetadata;
}

export interface MetricValidationIssue {
  readonly code: string;
  readonly message: string;
  readonly executionId?: ExecutionId;
  readonly category?: MetricCategory;
  readonly stageId?: string;
  readonly eventId?: string;
  readonly metadata?: TimelineSafeMetadata;
}

export interface MetricsValidationResult {
  readonly valid: boolean;
  readonly errors: readonly MetricValidationIssue[];
  readonly warnings: readonly MetricWarning[];
  readonly checkedCategories: readonly MetricCategory[];
  readonly omittedCategories: readonly MetricCategory[];
  readonly invalidCategories: readonly MetricCategory[];
}

export type MetricsAvailabilitySummary = Readonly<Record<MetricCategory, MetricAvailability>>;

export interface MetricsSourceSummary {
  readonly timelineSchemaVersion: string;
  readonly timelineEventCount: number;
  readonly timelineStageCount: number;
  readonly sourceEventCount: number;
  readonly timelineValid: boolean;
  readonly eventSourceProvided: boolean;
}

export interface MetricsSnapshot {
  readonly executionId: ExecutionId;
  readonly status: MetricStatus;
  readonly availability: MetricsAvailabilitySummary;
  readonly execution: ExecutionMetrics;
  readonly stages: readonly StageMetrics[];
  readonly provider: ProviderMetrics;
  readonly tokens: TokenMetrics;
  readonly safety: SafetyMetrics;
  readonly confidence: ConfidenceMetrics;
  readonly retry: RetryMetrics;
  readonly fallback: FallbackMetrics;
  readonly warnings: readonly MetricWarning[];
  readonly validation: MetricsValidationResult;
  readonly createdAt: string;
  readonly schemaVersion: string;
  readonly sourceSummary: MetricsSourceSummary;
  readonly metadata: MetricsSafeMetadata;
}

export type MetricsPolicyMode = 'reject' | 'warn' | 'omit';

export interface MetricsPolicy {
  readonly requireCompleteTimeline: boolean;
  readonly allowIncompleteTimeline: boolean;
  readonly allowUnknownStages: boolean;
  readonly allowUnknownEvents: boolean;
  readonly allowPartialMetrics: boolean;
  readonly missingMetricMode: MetricsPolicyMode;
  readonly invalidMetricMode: MetricsPolicyMode;
  readonly inconsistentSourceMode: MetricsPolicyMode;
  readonly durationValidationMode: MetricsPolicyMode;
  readonly tokenValidationMode: MetricsPolicyMode;
  readonly confidenceValidationMode: MetricsPolicyMode;
  readonly missingEventMode: MetricsPolicyMode;
  readonly invalidTimelineMode: MetricsPolicyMode;
  readonly eventExecutionMismatchMode: MetricsPolicyMode;
  readonly maximumEvents: number;
  readonly maximumStages: number;
  readonly maximumWarnings: number;
  readonly maximumMetadataKeys: number;
  readonly maximumMetadataDepth: number;
  readonly includeStageMetrics: boolean;
  readonly includeProviderMetrics: boolean;
  readonly includeTokenMetrics: boolean;
  readonly includeSafetyMetrics: boolean;
  readonly includeConfidenceMetrics: boolean;
  readonly includeRetryMetrics: boolean;
  readonly includeFallbackMetrics: boolean;
  readonly freezeOutput: boolean;
}

export interface MetricsBuildOptions {
  readonly events?: readonly ObservabilityEvent[];
  readonly policy?: Partial<MetricsPolicy>;
  readonly createdAt?: string;
  readonly metadata?: MetricsSafeMetadata;
}

export interface MetricsBuildResult {
  readonly metrics: MetricsSnapshot;
  readonly validation: MetricsValidationResult;
  readonly warnings: readonly MetricWarning[];
}

export interface MetricsBuilder {
  build(input: MetricsBuildInput): MetricsBuildResult;
  build(timeline: TimelineSnapshot, options?: MetricsBuildOptions): MetricsBuildResult;
}

export interface MetricsClock {
  now(): Date;
}

export interface MetricsServiceDependencies {
  readonly builder?: MetricsBuilder;
  readonly timelineService?: TimelineService;
  readonly clock?: MetricsClock;
  readonly defaultPolicy?: Partial<MetricsPolicy>;
}

export interface MetricsService {
  build(input: MetricsBuildInput): MetricsBuildResult;
  build(timeline: TimelineSnapshot, options?: MetricsBuildOptions): MetricsBuildResult;
  buildFromEvents(events: readonly ObservabilityEvent[], options?: Omit<MetricsBuildOptions, 'events'>): MetricsBuildResult;
}
