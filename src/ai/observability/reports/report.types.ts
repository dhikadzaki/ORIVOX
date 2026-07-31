import type { Diagnostic, DiagnosticCategory, DiagnosticRecommendationPriority, DiagnosticSeverity, DiagnosticStatus, DiagnosticsSnapshot } from '../diagnostics/index.js';
import type { MetricAvailability, MetricStatus, MetricsSnapshot } from '../metrics/index.js';
import type { ExecutionId, ExecutionTimelineStatus, StageTimelineStatus, TimelineSafeMetadata, TimelineSafeValue, TimelineSnapshot } from '../timeline/index.js';

export type ReportSafeValue = TimelineSafeValue;
export type ReportSafeMetadata = TimelineSafeMetadata;

export type ExecutionReportStatus = 'complete' | 'partial' | 'invalid' | 'unavailable';

export type ExecutionOutcome = 'succeeded' | 'failed' | 'cancelled' | 'timed-out' | 'degraded' | 'incomplete' | 'unknown';

export type ExecutionReportSectionId =
  | 'overview'
  | 'lifecycle'
  | 'timeline'
  | 'stages'
  | 'metrics'
  | 'provider'
  | 'tokens'
  | 'safety'
  | 'confidence'
  | 'retries'
  | 'fallback'
  | 'diagnostics'
  | 'recommendations'
  | 'warnings'
  | 'validation'
  | 'metadata';

export type ExecutionReportSectionStatus = ExecutionReportStatus | 'omitted' | 'not-applicable';

export type ExecutionReportAvailability = MetricAvailability | 'partial';

export type ExecutionReportDeduplicationMode = 'reject' | 'keep-first' | 'keep-highest-priority' | 'merge-safe';

export type ExecutionReportLimitMode = 'reject' | 'warn' | 'truncate';

export type ExecutionReportDataCompleteness = 'complete' | 'partial' | 'unavailable' | 'invalid';

export type ExecutionReportWarningSource = 'timeline' | 'metrics' | 'diagnostics' | 'report-builder' | 'report-validator';

export type ExecutionReportSourceConsistency = 'consistent' | 'mismatch' | 'invalid' | 'unavailable';

export type ExecutionReportWarningCode =
  | 'REPORT_PARTIAL'
  | 'REPORT_TIMELINE_INVALID'
  | 'REPORT_METRICS_INVALID'
  | 'REPORT_DIAGNOSTICS_INVALID'
  | 'REPORT_SOURCE_PARTIAL'
  | 'REPORT_SOURCE_UNAVAILABLE'
  | 'REPORT_SOURCE_EXECUTION_ID_MISMATCH'
  | 'REPORT_SECTION_UNAVAILABLE'
  | 'REPORT_SECTION_PARTIAL'
  | 'REPORT_SECTION_OMITTED'
  | 'REPORT_SOURCE_INCONSISTENT'
  | 'REPORT_LIMIT_REACHED'
  | 'REPORT_TIMELINE_TRUNCATED'
  | 'REPORT_STAGE_REPORTS_TRUNCATED'
  | 'REPORT_EVIDENCE_TRUNCATED'
  | 'REPORT_METADATA_TRUNCATED'
  | 'REPORT_DIAGNOSTIC_OMITTED'
  | 'REPORT_RECOMMENDATION_OMITTED'
  | 'REPORT_WARNING_OMITTED'
  | 'REPORT_SERIALIZATION_WARNING'
  | 'REPORT_METADATA_UNSAFE'
  | 'REPORT_POLICY_PARTIAL'
  | 'REPORT_VALIDATION_WARNING';

export interface ExecutionReportWarning {
  readonly code: ExecutionReportWarningCode | string;
  readonly source: ExecutionReportWarningSource;
  readonly message: string;
  readonly sectionId?: ExecutionReportSectionId;
  readonly category?: string;
  readonly stageId?: string;
  readonly ruleId?: string;
  readonly metadata?: ReportSafeMetadata;
}

export interface ExecutionReportValidationIssue {
  readonly code: string;
  readonly message: string;
  readonly executionId?: ExecutionId;
  readonly sectionId?: ExecutionReportSectionId;
  readonly source?: ExecutionReportWarningSource;
  readonly metadata?: ReportSafeMetadata;
}

export interface ExecutionReportValidationResult {
  readonly valid: boolean;
  readonly errors: readonly ExecutionReportValidationIssue[];
  readonly warnings: readonly ExecutionReportWarning[];
  readonly sourceConsistency: ExecutionReportSourceConsistency;
  readonly projectionComplete: boolean;
  readonly serializationSafe: boolean;
  readonly checkedSections: readonly ExecutionReportSectionId[];
  readonly completeSections: readonly ExecutionReportSectionId[];
  readonly partialSections: readonly ExecutionReportSectionId[];
  readonly unavailableSections: readonly ExecutionReportSectionId[];
  readonly omittedSections: readonly ExecutionReportSectionId[];
  readonly unsafeValuesRemoved: number;
  readonly duplicateCount: number;
}

export interface ExecutionReportSourceReference {
  readonly source: Exclude<ExecutionReportWarningSource, 'report-builder' | 'report-validator'> | 'report';
  readonly executionId: ExecutionId;
  readonly schemaVersion?: string;
  readonly path?: string;
}

export type ExecutionReportSectionData = Readonly<Record<string, unknown>>;

export interface ExecutionReportSection<TData extends ExecutionReportSectionData = ExecutionReportSectionData> {
  readonly id: ExecutionReportSectionId;
  readonly title: string;
  readonly status: ExecutionReportSectionStatus;
  readonly order: number;
  readonly availability: ExecutionReportAvailability;
  readonly available: boolean;
  readonly summary: string;
  readonly data: TData;
  readonly warnings: readonly ExecutionReportWarning[];
  readonly sourceReferences: readonly ExecutionReportSourceReference[];
  readonly metadata: ReportSafeMetadata;
}

export interface ExecutionReportOverviewData extends ExecutionReportSectionData {
  readonly executionId: ExecutionId;
  readonly reportId: string;
  readonly executionOutcome: ExecutionOutcome;
  readonly reportStatus: ExecutionReportStatus;
  readonly startedAt?: string;
  readonly completedAt?: string;
  readonly durationMs?: number;
  readonly executionMode?: string;
  readonly providerUsed?: string;
  readonly modelUsed?: string;
  readonly stageCount: number;
  readonly completedStageCount: number;
  readonly failedStageCount: number;
  readonly retryCount?: number;
  readonly fallbackUsed: boolean;
  readonly diagnosticsStatus: DiagnosticStatus;
  readonly highestDiagnosticSeverity?: DiagnosticSeverity;
  readonly warningCount: number;
  readonly recommendationCount: number;
  readonly dataCompleteness: ExecutionReportDataCompleteness;
}

export interface ExecutionReportLifecycleData extends ExecutionReportSectionData {
  readonly lifecycleStatus: ExecutionTimelineStatus;
  readonly executionStarted: boolean;
  readonly executionTerminated: boolean;
  readonly terminalState?: ExecutionTimelineStatus;
  readonly startTime?: string;
  readonly endTime?: string;
  readonly durationMs?: number;
  readonly expectedStages: readonly string[];
  readonly observedStages: readonly string[];
  readonly incompleteStages: readonly string[];
  readonly skippedStages: readonly string[];
  readonly cancelledStages: readonly string[];
  readonly timedOutStages: readonly string[];
  readonly lifecycleWarnings: readonly ExecutionReportWarning[];
}

export interface SafeTimelineReportEntry {
  readonly sequence: number;
  readonly type: string;
  readonly stage?: string;
  readonly occurrence?: number;
  readonly status?: string;
  readonly startedAt?: string;
  readonly completedAt?: string;
  readonly durationMs?: number;
  readonly reasonCode?: string;
  readonly metadata: ReportSafeMetadata;
}

export interface ExecutionReportTimelineData extends ExecutionReportSectionData {
  readonly totalEntries: number;
  readonly orderedEntries: readonly SafeTimelineReportEntry[];
  readonly startTime?: string;
  readonly endTime?: string;
  readonly durationMs?: number;
  readonly terminalEntry?: SafeTimelineReportEntry;
  readonly timelineStatus: ExecutionTimelineStatus;
  readonly incomplete: boolean;
  readonly warnings: readonly ExecutionReportWarning[];
}

export interface StageReport {
  readonly stageId: string;
  readonly stageName: string;
  readonly occurrence: number;
  readonly status: StageTimelineStatus | string;
  readonly startedAt?: string;
  readonly completedAt?: string;
  readonly durationMs?: number;
  readonly retryCount?: number;
  readonly warningCount: number;
  readonly diagnosticsCount: number;
  readonly highestSeverity?: DiagnosticSeverity;
  readonly skipped: boolean;
  readonly fallbackRelated: boolean;
  readonly failureCode?: string;
  readonly summary: string;
}

export interface ExecutionReportStagesData extends ExecutionReportSectionData {
  readonly totalStages: number;
  readonly stageReports: readonly StageReport[];
}

export interface ExecutionReportMetricSubsection {
  readonly availability: ExecutionReportAvailability;
  readonly status: MetricStatus | ExecutionReportSectionStatus;
  readonly summary: string;
  readonly values: ExecutionReportSectionData;
  readonly warnings: readonly ExecutionReportWarning[];
  readonly sourceValidationState: 'valid' | 'invalid' | 'partial' | 'unknown';
}

export interface ExecutionReportMetricsData extends ExecutionReportSectionData {
  readonly execution: ExecutionReportMetricSubsection;
  readonly stages: ExecutionReportMetricSubsection;
  readonly provider: ExecutionReportMetricSubsection;
  readonly tokens: ExecutionReportMetricSubsection;
  readonly safety: ExecutionReportMetricSubsection;
  readonly confidence: ExecutionReportMetricSubsection;
  readonly retry: ExecutionReportMetricSubsection;
  readonly fallback: ExecutionReportMetricSubsection;
}

export interface ExecutionReportProviderData extends ExecutionReportSectionData {
  readonly used: boolean;
  readonly providerId?: string;
  readonly providerType?: string;
  readonly modelId?: string;
  readonly status: MetricStatus;
  readonly latencyMs?: number;
  readonly attemptCount?: number;
  readonly retryCount?: number;
  readonly timeout: boolean;
  readonly fallbackTriggered: boolean;
  readonly usageAvailable: boolean;
  readonly providerWarnings: readonly ExecutionReportWarning[];
  readonly providerDiagnostics: readonly ProjectedDiagnosticFinding[];
}

export interface ExecutionReportTokensData extends ExecutionReportSectionData {
  readonly available: boolean;
  readonly inputTokens?: number;
  readonly outputTokens?: number;
  readonly totalTokens?: number;
  readonly cachedTokens?: number;
  readonly reasoningTokens?: number;
  readonly providerReported: boolean;
  readonly calculatedTotal?: number;
  readonly consistencyStatus: string;
  readonly warnings: readonly ExecutionReportWarning[];
  readonly diagnostics: readonly ProjectedDiagnosticFinding[];
}

export interface ExecutionReportSafetyData extends ExecutionReportSectionData {
  readonly preflightStatus?: string;
  readonly postflightStatus?: string;
  readonly overallSafetyStatus: string;
  readonly reviewRequired: boolean;
  readonly rejected: boolean;
  readonly warningCount: number;
  readonly reasonCodes: readonly string[];
  readonly diagnostics: readonly ProjectedDiagnosticFinding[];
  readonly recommendations: readonly ProjectedRecommendation[];
}

export interface ExecutionReportConfidenceData extends ExecutionReportSectionData {
  readonly available: boolean;
  readonly score?: number;
  readonly range: readonly [number, number];
  readonly status: string;
  readonly level?: string;
  readonly overrideApplied: boolean;
  readonly capApplied: boolean;
  readonly floorApplied: boolean;
  readonly factorSummary: ReportSafeMetadata;
  readonly diagnostics: readonly ProjectedDiagnosticFinding[];
  readonly recommendations: readonly ProjectedRecommendation[];
}

export interface ExecutionReportRetryData extends ExecutionReportSectionData {
  readonly totalRetries?: number;
  readonly providerRetries?: number;
  readonly parserRecoveries?: number;
  readonly stageRetries?: number;
  readonly retryExhausted: boolean;
  readonly recoveredAfterRetry: boolean;
  readonly affectedStages: readonly string[];
  readonly diagnostics: readonly ProjectedDiagnosticFinding[];
  readonly recommendations: readonly ProjectedRecommendation[];
}

export interface ExecutionReportFallbackData extends ExecutionReportSectionData {
  readonly activated: boolean;
  readonly activationCount?: number;
  readonly trigger?: string;
  readonly fallbackType?: string;
  readonly fallbackOutcome?: string;
  readonly completed: boolean;
  readonly degradedExecution: boolean;
  readonly affectedStages: readonly string[];
  readonly diagnostics: readonly ProjectedDiagnosticFinding[];
  readonly recommendations: readonly ProjectedRecommendation[];
}

export interface ProjectedDiagnosticEvidence {
  readonly label: string;
  readonly value: string | number | boolean;
  readonly unit?: string;
  readonly source?: string;
  readonly stageId?: string;
  readonly providerId?: string;
}

export interface ProjectedDiagnosticFinding {
  readonly diagnosticId: string;
  readonly ruleId: string;
  readonly category: DiagnosticCategory;
  readonly severity: DiagnosticSeverity;
  readonly status: DiagnosticStatus;
  readonly title: string;
  readonly summary?: string;
  readonly evidence: readonly ProjectedDiagnosticEvidence[];
  readonly recommendations: readonly ProjectedRecommendation[];
  readonly stageId?: string;
  readonly providerId?: string;
  readonly fingerprint: string;
}

export interface ExecutionReportDiagnosticsData extends ExecutionReportSectionData {
  readonly overallStatus: DiagnosticStatus;
  readonly totalDiagnostics: number;
  readonly infoCount: number;
  readonly warningCount: number;
  readonly errorCount: number;
  readonly criticalCount: number;
  readonly highestSeverity?: DiagnosticSeverity;
  readonly affectedCategories: readonly DiagnosticCategory[];
  readonly affectedStages: readonly string[];
  readonly findings: readonly ProjectedDiagnosticFinding[];
  readonly partial: boolean;
  readonly valid: boolean;
}

export interface ProjectedRecommendation {
  readonly code: string;
  readonly title: string;
  readonly description: string;
  readonly priority: DiagnosticRecommendationPriority;
  readonly category: DiagnosticCategory;
  readonly relatedRuleId: string;
  readonly stageId?: string;
  readonly providerId?: string;
}

export interface ExecutionReportRecommendationsData extends ExecutionReportSectionData {
  readonly total: number;
  readonly highestPriority?: DiagnosticRecommendationPriority;
  readonly recommendations: readonly ProjectedRecommendation[];
  readonly affectedCategories: readonly DiagnosticCategory[];
  readonly affectedStages: readonly string[];
}

export interface ExecutionReportWarningsData extends ExecutionReportSectionData {
  readonly total: number;
  readonly warnings: readonly ExecutionReportWarning[];
}

export interface ExecutionReportValidationData extends ExecutionReportSectionData {
  readonly valid: boolean;
  readonly reportStatus: ExecutionReportStatus;
  readonly sourceConsistency: ExecutionReportSourceConsistency;
  readonly timelineValid: boolean;
  readonly metricsValid: boolean;
  readonly diagnosticsValid: boolean;
  readonly executionIdConsistent: boolean;
  readonly sectionsBuilt: readonly ExecutionReportSectionId[];
  readonly sectionsPartial: readonly ExecutionReportSectionId[];
  readonly sectionsUnavailable: readonly ExecutionReportSectionId[];
  readonly errorCount: number;
  readonly warningCount: number;
  readonly validationMessages: readonly string[];
}

export interface ExecutionReportSummary {
  readonly executionId: ExecutionId;
  readonly executionOutcome: ExecutionOutcome;
  readonly reportStatus: ExecutionReportStatus;
  readonly executionDurationMs?: number;
  readonly stageCount: number;
  readonly successfulStageCount: number;
  readonly failedStageCount: number;
  readonly skippedStageCount: number;
  readonly retryCount?: number;
  readonly fallbackUsed: boolean;
  readonly providerUsed?: string;
  readonly tokenUsageAvailable: boolean;
  readonly confidenceAvailable: boolean;
  readonly diagnosticsStatus: DiagnosticStatus;
  readonly highestSeverity?: DiagnosticSeverity;
  readonly totalDiagnostics: number;
  readonly recommendationCount: number;
  readonly warningCount: number;
  readonly dataCompleteness: ExecutionReportDataCompleteness;
  readonly valid: boolean;
}

export interface ExecutionReportSourceSummary {
  readonly timelineSchemaVersion: string;
  readonly timelineStatus: ExecutionTimelineStatus;
  readonly metricsSchemaVersion: string;
  readonly metricsStatus: MetricStatus;
  readonly diagnosticsSchemaVersion: string;
  readonly diagnosticsStatus: DiagnosticStatus;
  readonly sourceExecutionIds: readonly ExecutionId[];
  readonly sourceConsistency: ExecutionReportSourceConsistency;
  readonly sourceWarningCount: number;
  readonly sourcePartial: boolean;
}

export interface ExecutionReportMetadata {
  readonly generatedBy: string;
  readonly reportVersion: string;
  readonly schemaVersion: string;
  readonly executionMode?: string;
  readonly environment?: string;
  readonly applicationVersion?: string;
  readonly correlationId?: string;
  readonly tags: readonly string[];
  readonly values: ReportSafeMetadata;
}

export interface ExecutionReportMetadataSanitizationResult {
  readonly metadata: ExecutionReportMetadata;
  readonly unsafeValuesRemoved: number;
}

export interface ExecutionReportPolicy {
  readonly includeSections: readonly ExecutionReportSectionId[];
  readonly excludeSections: readonly ExecutionReportSectionId[];
  readonly requiredSections: readonly ExecutionReportSectionId[];
  readonly includeTimelineEntries: boolean;
  readonly includeStageDetails: boolean;
  readonly includeMetricsDetails: boolean;
  readonly includeDiagnosticEvidence: boolean;
  readonly includeRecommendations: boolean;
  readonly includeWarnings: boolean;
  readonly includeValidationDetails: boolean;
  readonly includeMetadata: boolean;
  readonly allowPartialReport: boolean;
  readonly strictSourceValidation: boolean;
  readonly omitUnavailableOptionalSections: boolean;
  readonly deduplicationMode: ExecutionReportDeduplicationMode;
  readonly limitExceededMode: ExecutionReportLimitMode;
  readonly maximumSections: number;
  readonly maximumTimelineEntries: number;
  readonly maximumStageReports: number;
  readonly maximumDiagnostics: number;
  readonly maximumRecommendations: number;
  readonly maximumWarnings: number;
  readonly maximumEvidenceEntries: number;
  readonly maximumMetadataEntries: number;
  readonly maximumMetadataDepth: number;
  readonly maximumSummaryLength: number;
  readonly maximumTitleLength: number;
  readonly maximumLabelLength: number;
  readonly maximumTags: number;
  readonly freezeOutput: boolean;
}

export interface ExecutionReportClock {
  now(): Date;
}

export interface ExecutionReportBuildInput {
  readonly timeline: TimelineSnapshot;
  readonly metrics: MetricsSnapshot;
  readonly diagnostics: DiagnosticsSnapshot;
  readonly policy?: Partial<ExecutionReportPolicy>;
  readonly metadata?: ReportSafeMetadata;
  readonly clock?: ExecutionReportClock;
  readonly schemaVersion?: string;
  readonly title?: string;
  readonly executionLabel?: string;
  readonly createdAt?: string;
}

export interface ExecutionReportBuildResult {
  readonly report: ExecutionReportSnapshot;
  readonly validation: ExecutionReportValidationResult;
  readonly warnings: readonly ExecutionReportWarning[];
}

export interface ExecutionReportServiceDependencies {
  readonly builder?: ExecutionReportBuilder;
  readonly clock?: ExecutionReportClock;
  readonly defaultPolicy?: Partial<ExecutionReportPolicy>;
}

export interface ExecutionReportBuildOptions {
  readonly policy?: Partial<ExecutionReportPolicy>;
  readonly metadata?: ReportSafeMetadata;
  readonly schemaVersion?: string;
  readonly title?: string;
  readonly executionLabel?: string;
  readonly createdAt?: string;
}

export interface ExecutionReportBuilder {
  build(input: ExecutionReportBuildInput): ExecutionReportBuildResult;
}

export interface ExecutionReportValidator {
  validate(report: ExecutionReportSnapshot, policy?: Partial<ExecutionReportPolicy>): ExecutionReportValidationResult;
}

export interface ExecutionReportService {
  build(input: ExecutionReportBuildInput): ExecutionReportBuildResult;
  build(timeline: TimelineSnapshot, metrics: MetricsSnapshot, diagnostics: DiagnosticsSnapshot, options?: ExecutionReportBuildOptions): ExecutionReportBuildResult;
}

export interface ExecutionReportSnapshot {
  readonly schemaVersion: string;
  readonly reportVersion: string;
  readonly reportId: string;
  readonly executionId: ExecutionId;
  readonly title: string;
  readonly label?: string;
  readonly createdAt: string;
  readonly status: ExecutionReportStatus;
  readonly outcome: ExecutionOutcome;
  readonly summary: ExecutionReportSummary;
  readonly sections: readonly ExecutionReportSection[];
  readonly sourceSummary: ExecutionReportSourceSummary;
  readonly warnings: readonly ExecutionReportWarning[];
  readonly validation: ExecutionReportValidationResult;
  readonly metadata: ExecutionReportMetadata;
}

export type ExecutionReport = ExecutionReportSnapshot;

export interface ExecutionReportQuery {
  getOverview(report: ExecutionReportSnapshot): ExecutionReportSection | undefined;
  getLifecycle(report: ExecutionReportSnapshot): ExecutionReportSection | undefined;
  getTimeline(report: ExecutionReportSnapshot): ExecutionReportSection | undefined;
  getStages(report: ExecutionReportSnapshot): readonly StageReport[];
  getStageById(report: ExecutionReportSnapshot, stageId: string): readonly StageReport[];
  getStageOccurrence(report: ExecutionReportSnapshot, stageId: string, occurrence: number): StageReport | undefined;
  getMetrics(report: ExecutionReportSnapshot): ExecutionReportSection | undefined;
  getProvider(report: ExecutionReportSnapshot): ExecutionReportSection | undefined;
  getTokens(report: ExecutionReportSnapshot): ExecutionReportSection | undefined;
  getSafety(report: ExecutionReportSnapshot): ExecutionReportSection | undefined;
  getConfidence(report: ExecutionReportSnapshot): ExecutionReportSection | undefined;
  getRetry(report: ExecutionReportSnapshot): ExecutionReportSection | undefined;
  getRetries(report: ExecutionReportSnapshot): ExecutionReportSection | undefined;
  getFallback(report: ExecutionReportSnapshot): ExecutionReportSection | undefined;
  getSection(report: ExecutionReportSnapshot, sectionId: ExecutionReportSectionId): ExecutionReportSection | undefined;
  hasSection(report: ExecutionReportSnapshot, sectionId: ExecutionReportSectionId): boolean;
  getWarnings(report: ExecutionReportSnapshot): readonly ExecutionReportWarning[];
  getDiagnostics(report: ExecutionReportSnapshot): readonly ProjectedDiagnosticFinding[];
  getRecommendations(report: ExecutionReportSnapshot): readonly ProjectedRecommendation[];
  getValidation(report: ExecutionReportSnapshot): ExecutionReportValidationResult;
  getSummary(report: ExecutionReportSnapshot): ExecutionReportSummary;
  getMetadata(report: ExecutionReportSnapshot): ExecutionReportMetadata;
  hasWarnings(report: ExecutionReportSnapshot): boolean;
  hasCriticalDiagnostics(report: ExecutionReportSnapshot): boolean;
  isComplete(report: ExecutionReportSnapshot): boolean;
  isPartial(report: ExecutionReportSnapshot): boolean;
  isInvalid(report: ExecutionReportSnapshot): boolean;
  isHealthy(report: ExecutionReportSnapshot): boolean;
}

export type ExecutionReportSourceSnapshots = {
  readonly timeline: TimelineSnapshot;
  readonly metrics: MetricsSnapshot;
  readonly diagnostics: DiagnosticsSnapshot;
};

export type ExecutionReportDiagnosticProjectionInput = Pick<Diagnostic, 'diagnosticId' | 'ruleId' | 'category' | 'severity' | 'status' | 'title' | 'summary' | 'stageId' | 'providerId' | 'fingerprint' | 'evidence' | 'recommendations'>;
