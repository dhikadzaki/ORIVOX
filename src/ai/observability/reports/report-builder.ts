import { DIAGNOSTIC_CATEGORIES, type Diagnostic, type DiagnosticCategory, type DiagnosticRecommendationPriority, type DiagnosticSeverity } from '../diagnostics/index.js';
import type { MetricAvailability, MetricCategory, MetricsSnapshot } from '../metrics/index.js';
import type { TimelineEntry, TimelineSafeMetadata, TimelineSnapshot } from '../timeline/index.js';
import { ExecutionReportError, toExecutionReportError } from './report-errors.js';
import { resolveReportPolicy, shouldBuildReportSection } from './report-policy.js';
import { deduplicateProjectedFindings, deduplicateProjectedRecommendations, deduplicateStageReports, limitReportSections, pushReportLimitWarning, reportAvailabilityFromMetricAvailability, reportStatusFromAvailability } from './report-projection.js';
import { createReportSection, orderReportSections } from './report-section.js';
import { createExecutionReportSnapshot } from './report-snapshot.js';
import { createExecutionReportSourceSummary, assertReportBuildInput, boundedReportLabel, boundedReportTitle, createExecutionReportId, dataCompletenessFromSources, sanitizeOptionalReportText, sanitizeReportIdentifier, sanitizeReportMetadata, sanitizeReportSafeMetadata, sanitizeReportScalar, sanitizeReportText } from './report-source.js';
import { REPORT_SCHEMA_VERSION, REPORT_VERSION, dataCompletenessFromSourceSummary, executionOutcomeFromTimelineStatus, reportStatusFromSourceSummary } from './report-status.js';
import { createExecutionReportSummary } from './report-summary.js';
import { createExecutionReportValidation, validateExecutionReportStructure } from './report-validator.js';
import { collectReportSourceWarnings, createReportWarning, deduplicateReportWarnings } from './report-warnings.js';
import type {
  ExecutionReportBuildInput,
  ExecutionReportBuildResult,
  ExecutionReportBuilder,
  ExecutionReportConfidenceData,
  ExecutionReportDiagnosticsData,
  ExecutionReportFallbackData,
  ExecutionReportLifecycleData,
  ExecutionReportMetricSubsection,
  ExecutionReportMetricsData,
  ExecutionReportOverviewData,
  ExecutionReportPolicy,
  ExecutionReportProviderData,
  ExecutionReportRecommendationsData,
  ExecutionReportRetryData,
  ExecutionReportSafetyData,
  ExecutionReportSection,
  ExecutionReportStatus,
  ExecutionReportTimelineData,
  ExecutionReportTokensData,
  ExecutionReportValidationData,
  ExecutionReportValidationResult,
  ExecutionReportWarningsData,
  ProjectedDiagnosticEvidence,
  ProjectedDiagnosticFinding,
  ProjectedRecommendation,
  SafeTimelineReportEntry,
  StageReport,
} from './report.types.js';

const nowIso = (input: ExecutionReportBuildInput): string => input.createdAt ?? input.clock?.now().toISOString() ?? new Date().toISOString();

const severityRank: Readonly<Record<DiagnosticSeverity, number>> = Object.freeze({ info: 0, warning: 1, error: 2, critical: 3 });
const recommendationPriorityRank: Readonly<Record<DiagnosticRecommendationPriority, number>> = Object.freeze({ low: 0, medium: 1, high: 2, urgent: 3 });

const cloneSafe = <T>(value: T): T => {
  const serialized = JSON.stringify(value);
  return serialized === undefined ? value : JSON.parse(serialized) as T;
};

const sourceReference = (source: 'timeline' | 'metrics' | 'diagnostics', executionId: string, schemaVersion: string, path?: string) => Object.freeze({
  source,
  executionId,
  schemaVersion,
  ...(path === undefined ? {} : { path }),
});

const sourceReferences = (input: ExecutionReportBuildInput) => Object.freeze({
  timeline: sourceReference('timeline', input.timeline.executionId, input.timeline.schemaVersion),
  metrics: sourceReference('metrics', input.metrics.executionId, input.metrics.schemaVersion),
  diagnostics: sourceReference('diagnostics', input.diagnostics.executionId, input.diagnostics.schemaVersion),
});

const reportStatusForSectionAvailability = (availability: MetricAvailability, valid = true, partial = false): ExecutionReportSection['status'] =>
  reportStatusFromAvailability(reportAvailabilityFromMetricAvailability(availability, partial), valid);

const availableForSectionAvailability = (availability: MetricAvailability): boolean => availability === 'available';

const metricCategoryAvailabilityForSection = (metrics: MetricsSnapshot, category: MetricCategory, availability: MetricAvailability) =>
  reportAvailabilityFromMetricAvailability(availability, metricSourceValidationState(metrics, category) === 'partial');

const metricCategoryStatusForSection = (metrics: MetricsSnapshot, category: MetricCategory, availability: MetricAvailability, valid = true): ExecutionReportSection['status'] =>
  reportStatusFromAvailability(metricCategoryAvailabilityForSection(metrics, category, availability), valid);

const categoryWarnings = (warnings: readonly ReturnType<typeof createReportWarning>[], sourceCategory: string): readonly ReturnType<typeof createReportWarning>[] =>
  Object.freeze(warnings.filter((warning) => warning.category === sourceCategory));

const projectEvidence = (diagnostic: Diagnostic, policy: ExecutionReportPolicy): readonly ProjectedDiagnosticEvidence[] => {
  if (!policy.includeDiagnosticEvidence) return Object.freeze([]);
  return Object.freeze(diagnostic.evidence.slice(0, policy.maximumEvidenceEntries).flatMap((evidence) => {
    const label = sanitizeOptionalReportText(evidence.label, 120);
    const value = sanitizeReportScalar(evidence.value);
    if (label === undefined || value === undefined) return [];
    const unit = sanitizeOptionalReportText(evidence.unit, 32);
    const stageId = sanitizeReportIdentifier(evidence.stageId);
    const providerId = sanitizeReportIdentifier(evidence.providerId);
    return [Object.freeze({
      label,
      value,
      ...(unit === undefined ? {} : { unit }),
      ...(evidence.source === undefined ? {} : { source: evidence.source }),
      ...(stageId === undefined ? {} : { stageId }),
      ...(providerId === undefined ? {} : { providerId }),
    })];
  }));
};

const projectRecommendation = (diagnostic: Diagnostic, recommendation: Diagnostic['recommendations'][number]): ProjectedRecommendation => {
  const stageId = sanitizeReportIdentifier(diagnostic.stageId);
  const providerId = sanitizeReportIdentifier(diagnostic.providerId);
  return Object.freeze({
    code: sanitizeReportText(recommendation.code, 160, 'RECOMMENDATION_REDACTED'),
    title: sanitizeReportText(recommendation.title, 160, 'Recommendation redacted.'),
    description: sanitizeReportText(recommendation.description, 512, 'Recommendation description redacted.'),
    priority: recommendation.priority,
    category: recommendation.category,
    relatedRuleId: sanitizeReportText(recommendation.relatedRuleId, 160, 'RULE_REDACTED'),
    ...(stageId === undefined ? {} : { stageId }),
    ...(providerId === undefined ? {} : { providerId }),
  });
};

const projectFinding = (diagnostic: Diagnostic, policy: ExecutionReportPolicy): ProjectedDiagnosticFinding => {
  const recommendations = policy.includeRecommendations
    ? Object.freeze(diagnostic.recommendations.map((recommendation) => projectRecommendation(diagnostic, recommendation)))
    : Object.freeze([] as ProjectedRecommendation[]);
  const summary = sanitizeOptionalReportText(diagnostic.summary, 512);
  const stageId = sanitizeReportIdentifier(diagnostic.stageId);
  const providerId = sanitizeReportIdentifier(diagnostic.providerId);
  return Object.freeze({
    diagnosticId: sanitizeReportText(diagnostic.diagnosticId, 160, 'diagnostic-redacted'),
    ruleId: sanitizeReportText(diagnostic.ruleId, 160, 'rule-redacted'),
    category: diagnostic.category,
    severity: diagnostic.severity,
    status: diagnostic.status,
    title: sanitizeReportText(diagnostic.title, 160, 'Diagnostic redacted.'),
    ...(summary === undefined ? {} : { summary }),
    evidence: projectEvidence(diagnostic, policy),
    recommendations,
    ...(stageId === undefined ? {} : { stageId }),
    ...(providerId === undefined ? {} : { providerId }),
    fingerprint: sanitizeReportText(diagnostic.fingerprint, 200, 'fingerprint-redacted'),
  });
};

const collectProjectedFindings = (input: ExecutionReportBuildInput, policy: ExecutionReportPolicy, builderWarnings: ReturnType<typeof createReportWarning>[]): readonly ProjectedDiagnosticFinding[] => {
  for (const diagnostic of input.diagnostics.diagnostics) {
    if (policy.includeDiagnosticEvidence && diagnostic.evidence.length > policy.maximumEvidenceEntries) {
      pushReportLimitWarning({
        policy,
        warnings: builderWarnings,
        code: 'REPORT_EVIDENCE_TRUNCATED',
        sectionId: 'diagnostics',
        message: `Diagnostic '${diagnostic.diagnosticId}' evidence was truncated for report projection.`,
        metadata: { diagnosticId: diagnostic.diagnosticId, maximumEvidenceEntries: policy.maximumEvidenceEntries },
      });
    }
  }
  const findings = input.diagnostics.diagnostics.slice(0, policy.maximumDiagnostics).map((diagnostic) => projectFinding(diagnostic, policy));
  if (input.diagnostics.diagnostics.length > findings.length) {
    pushReportLimitWarning({
      policy,
      warnings: builderWarnings,
      code: 'REPORT_DIAGNOSTIC_OMITTED',
      sectionId: 'diagnostics',
      message: 'Diagnostics projection limit reached; additional findings were omitted from report details.',
      metadata: { maximumDiagnostics: policy.maximumDiagnostics },
    });
  }
  return deduplicateProjectedFindings({ findings, policy, warnings: builderWarnings });
};

const collectRecommendations = (findings: readonly ProjectedDiagnosticFinding[], policy: ExecutionReportPolicy, builderWarnings: ReturnType<typeof createReportWarning>[]): readonly ProjectedRecommendation[] => {
  if (!policy.includeRecommendations) return Object.freeze([]);
  const recommendations: ProjectedRecommendation[] = [];
  for (const finding of findings) {
    for (const recommendation of finding.recommendations) {
      recommendations.push(recommendation);
    }
  }
  const deduplicated = deduplicateProjectedRecommendations({ recommendations, policy, warnings: builderWarnings });
  if (deduplicated.length > policy.maximumRecommendations) {
    pushReportLimitWarning({
      policy,
      warnings: builderWarnings,
      code: 'REPORT_RECOMMENDATION_OMITTED',
      sectionId: 'recommendations',
      message: 'Recommendation projection limit reached; additional recommendations were omitted from report details.',
      metadata: { maximumRecommendations: policy.maximumRecommendations },
    });
  }
  return Object.freeze(deduplicated.slice(0, policy.maximumRecommendations));
};

const highestPriority = (recommendations: readonly ProjectedRecommendation[]): DiagnosticRecommendationPriority | undefined => {
  let highest: DiagnosticRecommendationPriority | undefined;
  for (const recommendation of recommendations) {
    if (highest === undefined || recommendationPriorityRank[recommendation.priority] > recommendationPriorityRank[highest]) highest = recommendation.priority;
  }
  return highest;
};

const affectedCategories = (findings: readonly ProjectedDiagnosticFinding[]): readonly DiagnosticCategory[] => {
  const present = new Set(findings.map((finding) => finding.category));
  return Object.freeze(DIAGNOSTIC_CATEGORIES.filter((category) => present.has(category)));
};

const affectedStagesFromFindings = (findings: readonly ProjectedDiagnosticFinding[]): readonly string[] => {
  const seen = new Set<string>();
  for (const finding of findings) {
    if (finding.stageId !== undefined) seen.add(finding.stageId);
    for (const evidence of finding.evidence) {
      if (evidence.stageId !== undefined) seen.add(evidence.stageId);
    }
  }
  return Object.freeze([...seen]);
};

const findingsByCategory = (findings: readonly ProjectedDiagnosticFinding[], category: DiagnosticCategory): readonly ProjectedDiagnosticFinding[] =>
  Object.freeze(findings.filter((finding) => finding.category === category));

const recommendationsByCategory = (recommendations: readonly ProjectedRecommendation[], category: DiagnosticCategory): readonly ProjectedRecommendation[] =>
  Object.freeze(recommendations.filter((recommendation) => recommendation.category === category));

const timelineReasonCode = (entry: TimelineEntry): string | undefined => {
  const summaryReason = entry.summary.reasonCode ?? entry.summary.reason ?? entry.summary.code;
  const metadataReason = entry.metadata.reasonCode ?? entry.metadata.reason ?? entry.metadata.code;
  const value = typeof summaryReason === 'string' ? summaryReason : typeof metadataReason === 'string' ? metadataReason : undefined;
  return sanitizeReportIdentifier(value, 120);
};

const projectTimelineEntries = (timeline: TimelineSnapshot, policy: ExecutionReportPolicy, builderWarnings: ReturnType<typeof createReportWarning>[]): readonly SafeTimelineReportEntry[] => {
  if (!policy.includeTimelineEntries) return Object.freeze([]);
  let selected = timeline.entries.slice(0, policy.maximumTimelineEntries);
  if (timeline.entries.length > selected.length) {
    pushReportLimitWarning({
      policy,
      warnings: builderWarnings,
      code: 'REPORT_LIMIT_REACHED',
      sectionId: 'timeline',
      message: 'Timeline entry projection limit reached; additional entries were omitted from report details.',
      metadata: { maximumTimelineEntries: policy.maximumTimelineEntries },
    });
    if (policy.limitExceededMode === 'warn') {
      builderWarnings.push(createReportWarning({
        code: 'REPORT_TIMELINE_TRUNCATED',
        source: 'report-builder',
        sectionId: 'timeline',
        message: 'Timeline entries were truncated for bounded report projection.',
        metadata: { maximumTimelineEntries: policy.maximumTimelineEntries },
      }));
    }
  }
  const terminalSource = timeline.executionSpan.endEventId === undefined ? undefined : timeline.entries.find((entry) => entry.eventId === timeline.executionSpan.endEventId);
  if (terminalSource !== undefined && !selected.some((entry) => entry.eventId === terminalSource.eventId)) {
    selected = [...selected.slice(0, Math.max(0, policy.maximumTimelineEntries - 1)), terminalSource].sort((left, right) => left.sequence - right.sequence);
  }
  const occurrences = new Map<string, number>();
  return Object.freeze(selected.map((entry) => {
    let occurrence: number | undefined;
    if (entry.stageId !== undefined) {
      if (entry.lifecycleType === 'started' || !occurrences.has(entry.stageId)) occurrences.set(entry.stageId, (occurrences.get(entry.stageId) ?? 0) + 1);
      occurrence = occurrences.get(entry.stageId);
    }
    const terminal = ['completed', 'completed-with-warnings', 'failed', 'cancelled', 'timed-out', 'skipped', 'rejected', 'resolved'].includes(entry.lifecycleType);
    return Object.freeze({
      sequence: entry.sequence,
      type: entry.type,
      ...(entry.stageId === undefined ? {} : { stage: entry.stageId }),
      ...(occurrence === undefined ? {} : { occurrence }),
      status: entry.lifecycleType,
      ...(entry.lifecycleType === 'started' ? { startedAt: entry.timestamp } : {}),
      ...(terminal ? { completedAt: entry.timestamp } : {}),
      ...(timelineReasonCode(entry) === undefined ? {} : { reasonCode: timelineReasonCode(entry) }),
      metadata: sanitizeReportSafeMetadata(entry.metadata, policy) ?? Object.freeze({}),
    });
  }));
};

const terminalTimelineEntry = (timeline: TimelineSnapshot, entries: readonly SafeTimelineReportEntry[]): SafeTimelineReportEntry | undefined => {
  const terminalEventId = timeline.executionSpan.endEventId;
  if (terminalEventId === undefined) return undefined;
  const source = timeline.entries.find((entry) => entry.eventId === terminalEventId);
  return source === undefined ? undefined : entries.find((entry) => entry.sequence === source.sequence);
};

const buildStageDiagnosticIndex = (findings: readonly ProjectedDiagnosticFinding[]): ReadonlyMap<string, { readonly count: number; readonly highestSeverity?: DiagnosticSeverity }> => {
  const index = new Map<string, { count: number; highestSeverity?: DiagnosticSeverity }>();
  for (const finding of findings) {
    const stageIds = new Set<string>();
    if (finding.stageId !== undefined) stageIds.add(finding.stageId);
    for (const evidence of finding.evidence) {
      if (evidence.stageId !== undefined) stageIds.add(evidence.stageId);
    }
    for (const stageId of stageIds) {
      const current = index.get(stageId) ?? { count: 0 };
      const highestSeverity = current.highestSeverity === undefined || severityRank[finding.severity] > severityRank[current.highestSeverity]
        ? finding.severity
        : current.highestSeverity;
      index.set(stageId, { count: current.count + 1, highestSeverity });
    }
  }
  return index;
};

const buildStageReports = (metrics: MetricsSnapshot, findings: readonly ProjectedDiagnosticFinding[], policy: ExecutionReportPolicy, builderWarnings: ReturnType<typeof createReportWarning>[]): readonly StageReport[] => {
  if (!policy.includeStageDetails) return Object.freeze([]);
  const selected = metrics.stages.slice(0, policy.maximumStageReports);
  if (metrics.stages.length > selected.length) {
    pushReportLimitWarning({
      policy,
      warnings: builderWarnings,
      code: 'REPORT_LIMIT_REACHED',
      sectionId: 'stages',
      message: 'Stage report limit reached; additional stage reports were omitted from report details.',
      metadata: { maximumStageReports: policy.maximumStageReports },
    });
    if (policy.limitExceededMode === 'warn') {
      builderWarnings.push(createReportWarning({
        code: 'REPORT_STAGE_REPORTS_TRUNCATED',
        source: 'report-builder',
        sectionId: 'stages',
        message: 'Stage reports were truncated for bounded report projection.',
        metadata: { maximumStageReports: policy.maximumStageReports },
      }));
    }
  }
  const diagnosticsByStage = buildStageDiagnosticIndex(findings);
  const reports = selected.map((stage) => {
    const diagnosticSummary = diagnosticsByStage.get(stage.stageId);
    const fallbackRelated = metrics.fallback.failedStage === stage.stageId || (metrics.fallback.activated && stage.skipped);
    return Object.freeze({
      stageId: stage.stageId,
      stageName: stage.stageName,
      occurrence: stage.occurrence,
      status: stage.status,
      ...(stage.startedAt === undefined ? {} : { startedAt: stage.startedAt }),
      ...(stage.completedAt === undefined ? {} : { completedAt: stage.completedAt }),
      ...(stage.durationMs === undefined ? {} : { durationMs: stage.durationMs }),
      retryCount: stage.retryCount,
      warningCount: stage.warningCount,
      diagnosticsCount: diagnosticSummary?.count ?? 0,
      ...(diagnosticSummary?.highestSeverity === undefined ? {} : { highestSeverity: diagnosticSummary.highestSeverity }),
      skipped: stage.skipped,
      fallbackRelated,
      ...(stage.failureCode === undefined ? {} : { failureCode: stage.failureCode }),
      summary: `${stage.stageName} ${stage.status}.`,
    });
  });
  return deduplicateStageReports({ stages: reports, policy, warnings: builderWarnings });
};

const metricSourceValidationState = (metrics: MetricsSnapshot, category: MetricCategory): ExecutionReportMetricSubsection['sourceValidationState'] => {
  if (metrics.validation.invalidCategories.includes(category)) return 'invalid';
  if (metrics.status === 'partial' || metrics.availability[category] === 'unavailable' || metrics.availability[category] === 'omitted') return 'partial';
  return metrics.validation.valid ? 'valid' : 'unknown';
};

const metricSubsection = (details: {
  readonly category: MetricCategory;
  readonly availability: MetricAvailability;
  readonly status: MetricsSnapshot['status'] | ExecutionReportSection['status'];
  readonly values: Record<string, unknown>;
  readonly metrics: MetricsSnapshot;
  readonly warnings: readonly ReturnType<typeof createReportWarning>[];
  readonly policy: ExecutionReportPolicy;
}): ExecutionReportMetricSubsection => Object.freeze({
  availability: reportAvailabilityFromMetricAvailability(details.availability, metricSourceValidationState(details.metrics, details.category) === 'partial'),
  status: details.status,
  summary: `${details.category} metrics are ${details.availability}.`,
  values: details.policy.includeMetricsDetails ? cloneSafe(details.values) as Record<string, unknown> : Object.freeze({ availability: details.availability, status: details.status }),
  warnings: categoryWarnings(details.warnings, details.category),
  sourceValidationState: metricSourceValidationState(details.metrics, details.category),
});

const buildOverviewData = (details: {
  readonly input: ExecutionReportBuildInput;
  readonly reportId: string;
  readonly status: ExecutionReportStatus;
  readonly warningCount: number;
  readonly recommendationCount: number;
}): ExecutionReportOverviewData => {
  const metrics = details.input.metrics;
  const diagnostics = details.input.diagnostics;
  const sourceSummary = createExecutionReportSourceSummary(details.input);
  return Object.freeze({
    executionId: details.input.timeline.executionId,
    reportId: details.reportId,
    executionOutcome: executionOutcomeFromTimelineStatus(details.input.timeline.status),
    reportStatus: details.status,
    ...(details.input.timeline.executionSpan.startedAt === undefined ? {} : { startedAt: details.input.timeline.executionSpan.startedAt }),
    ...(details.input.timeline.executionSpan.completedAt === undefined ? {} : { completedAt: details.input.timeline.executionSpan.completedAt }),
    ...(details.input.timeline.executionSpan.durationMs === undefined ? {} : { durationMs: details.input.timeline.executionSpan.durationMs }),
    ...(metrics.execution.executionMode === undefined ? {} : { executionMode: metrics.execution.executionMode }),
    ...(metrics.provider.providerId === undefined ? {} : { providerUsed: metrics.provider.providerId }),
    ...(metrics.provider.modelId === undefined ? {} : { modelUsed: metrics.provider.modelId }),
    stageCount: metrics.execution.totalStages,
    completedStageCount: metrics.execution.completedStages + metrics.execution.completedWithWarningsStages,
    failedStageCount: metrics.execution.failedStages,
    ...(metrics.retry.availability === 'unavailable' || metrics.retry.availability === 'omitted' ? {} : { retryCount: metrics.retry.retryCount }),
    fallbackUsed: metrics.fallback.activated || metrics.execution.fallbackActivated,
    diagnosticsStatus: diagnostics.status,
    ...(diagnostics.summary.highestSeverity === undefined ? {} : { highestDiagnosticSeverity: diagnostics.summary.highestSeverity }),
    warningCount: details.warningCount,
    recommendationCount: details.recommendationCount,
    dataCompleteness: dataCompletenessFromSourceSummary(sourceSummary),
  });
};

export class DefaultExecutionReportBuilder implements ExecutionReportBuilder {
  build(input: ExecutionReportBuildInput): ExecutionReportBuildResult {
    try {
      assertReportBuildInput(input);
      const policy = resolveReportPolicy(input.policy);
      const schemaVersion = input.schemaVersion ?? REPORT_SCHEMA_VERSION;
      const reportVersion = REPORT_VERSION;
      const sourceSummary = createExecutionReportSourceSummary(input);
      if (sourceSummary.sourceConsistency !== 'consistent') {
        throw new ExecutionReportError({
          code: 'REPORT_EXECUTION_ID_MISMATCH',
          message: 'Execution report source execution IDs must match.',
          executionId: input.timeline.executionId,
          metadata: { sourceExecutionIds: sourceSummary.sourceExecutionIds },
        });
      }
      if (sourceSummary.timelineSchemaVersion !== REPORT_SCHEMA_VERSION || sourceSummary.metricsSchemaVersion !== REPORT_SCHEMA_VERSION || sourceSummary.diagnosticsSchemaVersion !== REPORT_SCHEMA_VERSION) {
        throw new ExecutionReportError({
          code: 'REPORT_SCHEMA_INCOMPATIBLE',
          message: 'Execution report source schema versions must be compatible with report schema 1.0.',
          executionId: input.timeline.executionId,
          metadata: {
            timelineSchemaVersion: sourceSummary.timelineSchemaVersion,
            metricsSchemaVersion: sourceSummary.metricsSchemaVersion,
            diagnosticsSchemaVersion: sourceSummary.diagnosticsSchemaVersion,
          },
        });
      }
      if (policy.strictSourceValidation && (!input.timeline.validation.valid || !input.metrics.validation.valid || !input.diagnostics.validation.valid)) {
        throw new ExecutionReportError({ code: 'REPORT_SOURCE_INVALID', message: 'Execution report policy rejects invalid source snapshots.', executionId: input.timeline.executionId });
      }
      if (!policy.allowPartialReport && sourceSummary.sourcePartial) {
        throw new ExecutionReportError({ code: 'REPORT_SOURCE_INVALID', message: 'Execution report policy rejects partial source snapshots.', executionId: input.timeline.executionId });
      }
      const builderWarnings: ReturnType<typeof createReportWarning>[] = [];
      if (!input.timeline.validation.valid) builderWarnings.push(createReportWarning({ code: 'REPORT_TIMELINE_INVALID', source: 'report-builder', message: 'Report was built from an invalid Timeline snapshot.' }));
      if (!input.metrics.validation.valid) builderWarnings.push(createReportWarning({ code: 'REPORT_METRICS_INVALID', source: 'report-builder', message: 'Report was built from an invalid Metrics snapshot.' }));
      if (!input.diagnostics.validation.valid) builderWarnings.push(createReportWarning({ code: 'REPORT_DIAGNOSTICS_INVALID', source: 'report-builder', message: 'Report was built from an invalid Diagnostics snapshot.' }));
      if (sourceSummary.sourcePartial) builderWarnings.push(createReportWarning({ code: 'REPORT_SOURCE_PARTIAL', source: 'report-builder', message: 'Report source snapshots are valid but partial or incomplete.' }));
      const reportId = createExecutionReportId({ executionId: input.timeline.executionId, schemaVersion, reportVersion });
      const metadataResult = sanitizeReportMetadata({ metadata: input.metadata, policy, schemaVersion, reportVersion, executionMode: input.metrics.execution.executionMode });
      if (metadataResult.unsafeValuesRemoved > 0) {
        builderWarnings.push(createReportWarning({
          code: 'REPORT_METADATA_TRUNCATED',
          source: 'report-builder',
          sectionId: 'metadata',
          message: 'Report metadata was sanitized or truncated for safe serialization.',
          metadata: { unsafeValuesRemoved: metadataResult.unsafeValuesRemoved },
        }));
      }
      const requestedSectionCount = policy.includeSections.filter((sectionId) => !policy.excludeSections.includes(sectionId)).length;
      if (requestedSectionCount > policy.maximumSections) {
        pushReportLimitWarning({
          policy,
          warnings: builderWarnings,
          code: 'REPORT_LIMIT_REACHED',
          message: 'Report section limit reached; optional sections will be omitted from report details.',
          metadata: { maximumSections: policy.maximumSections, requestedSectionCount },
        });
      }
      const refs = sourceReferences(input);
      const findings = collectProjectedFindings(input, policy, builderWarnings);
      const recommendations = collectRecommendations(findings, policy, builderWarnings);
      const timelineEntries = projectTimelineEntries(input.timeline, policy, builderWarnings);
      const stageReports = buildStageReports(input.metrics, findings, policy, builderWarnings);
      const warnings = collectReportSourceWarnings({
        timelineWarnings: input.timeline.warnings,
        metricsWarnings: input.metrics.warnings,
        diagnosticWarnings: input.diagnostics.warnings,
        builderWarnings,
        maximumWarnings: policy.maximumWarnings,
        deduplicationMode: policy.deduplicationMode,
      });
      const dataCompleteness = dataCompletenessFromSources(sourceSummary);
      const outcome = executionOutcomeFromTimelineStatus(input.timeline.status);
      const preliminaryStatus = reportStatusFromSourceSummary(sourceSummary, true);
      const title = boundedReportTitle(input.title, policy);
      const label = boundedReportLabel(input.executionLabel, policy);
      const createdAt = nowIso(input);
      const buildSections = (status: ExecutionReportStatus, validation: ExecutionReportValidationResult): readonly ExecutionReportSection[] => {
        const sections: ExecutionReportSection[] = [];
        const add = (section: ExecutionReportSection): void => {
          if (shouldBuildReportSection(policy, section.id)) sections.push(section);
        };
        add(createReportSection<ExecutionReportOverviewData>({
          id: 'overview',
          status,
          available: status === 'complete' || status === 'partial',
          summary: `Execution ${input.timeline.executionId} report is ${status}.`,
          data: buildOverviewData({ input, reportId, status, warningCount: warnings.length, recommendationCount: recommendations.length }),
          sourceReferences: [refs.timeline, refs.metrics, refs.diagnostics],
        }));
        add(createReportSection<ExecutionReportLifecycleData>({
          id: 'lifecycle',
          status: input.timeline.validation.valid && input.timeline.status !== 'incomplete' && input.timeline.status !== 'invalid' ? 'complete' : 'partial',
          available: true,
          summary: `Execution lifecycle is ${input.timeline.status}.`,
          data: Object.freeze({
            lifecycleStatus: input.timeline.status,
            executionStarted: input.timeline.executionSpan.startedAt !== undefined,
            executionTerminated: input.timeline.executionSpan.completedAt !== undefined,
            ...(input.timeline.executionSpan.completedAt === undefined ? {} : { terminalState: input.timeline.status }),
            ...(input.timeline.executionSpan.startedAt === undefined ? {} : { startTime: input.timeline.executionSpan.startedAt }),
            ...(input.timeline.executionSpan.completedAt === undefined ? {} : { endTime: input.timeline.executionSpan.completedAt }),
            ...(input.timeline.executionSpan.durationMs === undefined ? {} : { durationMs: input.timeline.executionSpan.durationMs }),
            expectedStages: Object.freeze([]),
            observedStages: Object.freeze(input.timeline.stages.map((stage) => stage.stageId)),
            incompleteStages: Object.freeze(input.timeline.stages.filter((stage) => stage.status === 'incomplete').map((stage) => stage.stageId)),
            skippedStages: Object.freeze(input.timeline.stages.filter((stage) => stage.status === 'skipped').map((stage) => stage.stageId)),
            cancelledStages: Object.freeze(input.timeline.stages.filter((stage) => stage.status === 'cancelled').map((stage) => stage.stageId)),
            timedOutStages: Object.freeze(input.timeline.stages.filter((stage) => stage.status === 'timed-out').map((stage) => stage.stageId)),
            lifecycleWarnings: warnings.filter((warning) => warning.source === 'timeline'),
          }),
          warnings: warnings.filter((warning) => warning.source === 'timeline'),
          sourceReferences: [refs.timeline],
        }));
        add(createReportSection<ExecutionReportTimelineData>({
          id: 'timeline',
          status: input.timeline.validation.valid ? input.timeline.status === 'incomplete' ? 'partial' : 'complete' : 'invalid',
          available: true,
          summary: `Timeline contains ${input.timeline.eventCount} entries.`,
          data: Object.freeze({
            totalEntries: input.timeline.eventCount,
            orderedEntries: timelineEntries,
            ...(input.timeline.executionSpan.startedAt === undefined ? {} : { startTime: input.timeline.executionSpan.startedAt }),
            ...(input.timeline.executionSpan.completedAt === undefined ? {} : { endTime: input.timeline.executionSpan.completedAt }),
            ...(input.timeline.executionSpan.durationMs === undefined ? {} : { durationMs: input.timeline.executionSpan.durationMs }),
            ...(terminalTimelineEntry(input.timeline, timelineEntries) === undefined ? {} : { terminalEntry: terminalTimelineEntry(input.timeline, timelineEntries) }),
            timelineStatus: input.timeline.status,
            incomplete: input.timeline.status === 'incomplete',
            warnings: warnings.filter((warning) => warning.source === 'timeline'),
          }),
          warnings: warnings.filter((warning) => warning.source === 'timeline'),
          sourceReferences: [refs.timeline],
        }));
        add(createReportSection({
          id: 'stages',
          status: stageReports.length < input.metrics.stages.length ? 'partial' : 'complete',
          available: true,
          summary: `Report includes ${stageReports.length} stage report(s).`,
          data: Object.freeze({ totalStages: input.metrics.execution.totalStages, stageReports }),
          sourceReferences: [refs.timeline, refs.metrics, refs.diagnostics],
        }));
        add(createReportSection<ExecutionReportMetricsData>({
          id: 'metrics',
          status: input.metrics.validation.valid ? input.metrics.status === 'complete' ? 'complete' : 'partial' : 'invalid',
          available: true,
          summary: `Metrics snapshot is ${input.metrics.status}.`,
          data: Object.freeze({
            execution: metricSubsection({ category: 'execution', availability: input.metrics.availability.execution, status: input.metrics.status, values: input.metrics.execution as unknown as Record<string, unknown>, metrics: input.metrics, warnings, policy }),
            stages: metricSubsection({ category: 'stage', availability: input.metrics.availability.stage, status: input.metrics.status, values: { stages: input.metrics.stages }, metrics: input.metrics, warnings, policy }),
            provider: metricSubsection({ category: 'provider', availability: input.metrics.availability.provider, status: input.metrics.provider.status, values: input.metrics.provider as unknown as Record<string, unknown>, metrics: input.metrics, warnings, policy }),
            tokens: metricSubsection({ category: 'token', availability: input.metrics.availability.token, status: reportStatusForSectionAvailability(input.metrics.tokens.availability), values: input.metrics.tokens as unknown as Record<string, unknown>, metrics: input.metrics, warnings, policy }),
            safety: metricSubsection({ category: 'safety', availability: input.metrics.availability.safety, status: reportStatusForSectionAvailability(input.metrics.safety.availability), values: input.metrics.safety as unknown as Record<string, unknown>, metrics: input.metrics, warnings, policy }),
            confidence: metricSubsection({ category: 'confidence', availability: input.metrics.availability.confidence, status: reportStatusForSectionAvailability(input.metrics.confidence.availability), values: input.metrics.confidence as unknown as Record<string, unknown>, metrics: input.metrics, warnings, policy }),
            retry: metricSubsection({ category: 'retry', availability: input.metrics.availability.retry, status: reportStatusForSectionAvailability(input.metrics.retry.availability), values: input.metrics.retry as unknown as Record<string, unknown>, metrics: input.metrics, warnings, policy }),
            fallback: metricSubsection({ category: 'fallback', availability: input.metrics.availability.fallback, status: reportStatusForSectionAvailability(input.metrics.fallback.availability), values: input.metrics.fallback as unknown as Record<string, unknown>, metrics: input.metrics, warnings, policy }),
          }),
          warnings: warnings.filter((warning) => warning.source === 'metrics'),
          sourceReferences: [refs.metrics],
        }));
        add(createReportSection<ExecutionReportProviderData>({
          id: 'provider',
          status: metricCategoryStatusForSection(input.metrics, 'provider', input.metrics.provider.availability, input.metrics.provider.status !== 'invalid'),
          availability: metricCategoryAvailabilityForSection(input.metrics, 'provider', input.metrics.provider.availability),
          available: availableForSectionAvailability(input.metrics.provider.availability),
          summary: input.metrics.provider.executed ? 'Provider execution data is available.' : 'Provider execution data is not available.',
          data: Object.freeze({
            used: input.metrics.provider.executed && input.metrics.provider.availability === 'available',
            ...(input.metrics.provider.providerId === undefined ? {} : { providerId: sanitizeReportIdentifier(input.metrics.provider.providerId) }),
            ...(input.metrics.provider.modelId === undefined ? {} : { modelId: sanitizeReportIdentifier(input.metrics.provider.modelId) }),
            status: input.metrics.provider.status,
            ...(input.metrics.provider.latencyMs === undefined ? {} : { latencyMs: input.metrics.provider.latencyMs }),
            ...(input.metrics.provider.executed ? { attemptCount: input.metrics.provider.retryCount + 1 } : {}),
            retryCount: input.metrics.provider.retryCount,
            timeout: input.metrics.provider.timedOut,
            fallbackTriggered: input.metrics.fallback.activated,
            usageAvailable: input.metrics.tokens.availability === 'available',
            providerWarnings: categoryWarnings(warnings, 'provider'),
            providerDiagnostics: findingsByCategory(findings, 'provider'),
          }),
          warnings: categoryWarnings(warnings, 'provider'),
          sourceReferences: [refs.metrics, refs.diagnostics],
        }));
        add(createReportSection<ExecutionReportTokensData>({
          id: 'tokens',
          status: metricCategoryStatusForSection(input.metrics, 'token', input.metrics.tokens.availability),
          availability: metricCategoryAvailabilityForSection(input.metrics, 'token', input.metrics.tokens.availability),
          available: input.metrics.tokens.availability === 'available',
          summary: input.metrics.tokens.availability === 'available' ? 'Token usage is available.' : 'Token usage is unavailable or not applicable.',
          data: Object.freeze({
            available: input.metrics.tokens.availability === 'available',
            ...(input.metrics.tokens.inputTokens === undefined ? {} : { inputTokens: input.metrics.tokens.inputTokens }),
            ...(input.metrics.tokens.outputTokens === undefined ? {} : { outputTokens: input.metrics.tokens.outputTokens }),
            ...(input.metrics.tokens.totalTokens === undefined ? {} : { totalTokens: input.metrics.tokens.totalTokens }),
            ...(input.metrics.tokens.cachedTokens === undefined ? {} : { cachedTokens: input.metrics.tokens.cachedTokens }),
            ...(input.metrics.tokens.reasoningTokens === undefined ? {} : { reasoningTokens: input.metrics.tokens.reasoningTokens }),
            providerReported: input.metrics.tokens.providerReported,
            ...(input.metrics.tokens.calculatedTotal === undefined ? {} : { calculatedTotal: input.metrics.tokens.calculatedTotal }),
            consistencyStatus: input.metrics.tokens.consistency,
            warnings: categoryWarnings(warnings, 'token'),
            diagnostics: findingsByCategory(findings, 'token'),
          }),
          warnings: categoryWarnings(warnings, 'token'),
          sourceReferences: [refs.metrics, refs.diagnostics],
        }));
        add(createReportSection<ExecutionReportSafetyData>({
          id: 'safety',
          status: metricCategoryStatusForSection(input.metrics, 'safety', input.metrics.safety.availability),
          availability: metricCategoryAvailabilityForSection(input.metrics, 'safety', input.metrics.safety.availability),
          available: input.metrics.safety.availability === 'available',
          summary: input.metrics.safety.rejected ? 'Safety rejected the execution.' : 'Safety data is projected from metrics.',
          data: Object.freeze({
            ...(input.metrics.safety.preflightStatus === undefined ? {} : { preflightStatus: input.metrics.safety.preflightStatus }),
            ...(input.metrics.safety.postflightStatus === undefined ? {} : { postflightStatus: input.metrics.safety.postflightStatus }),
            overallSafetyStatus: input.metrics.safety.rejected ? 'rejected' : input.metrics.safety.reviewRequiredCount > 0 ? 'review-required' : input.metrics.safety.highestDisposition ?? 'unknown',
            reviewRequired: input.metrics.safety.reviewRequiredCount > 0,
            rejected: input.metrics.safety.rejected,
            warningCount: input.metrics.safety.warningCount,
            reasonCodes: Object.freeze(findingsByCategory(findings, 'safety').map((finding) => finding.ruleId)),
            diagnostics: findingsByCategory(findings, 'safety'),
            recommendations: recommendationsByCategory(recommendations, 'safety'),
          }),
          warnings: categoryWarnings(warnings, 'safety'),
          sourceReferences: [refs.metrics, refs.diagnostics],
        }));
        add(createReportSection<ExecutionReportConfidenceData>({
          id: 'confidence',
          status: metricCategoryStatusForSection(input.metrics, 'confidence', input.metrics.confidence.availability),
          availability: metricCategoryAvailabilityForSection(input.metrics, 'confidence', input.metrics.confidence.availability),
          available: input.metrics.confidence.availability === 'available',
          summary: input.metrics.confidence.availability === 'available' ? 'AI confidence data is available.' : 'AI confidence data is unavailable or not applicable.',
          data: Object.freeze({
            available: input.metrics.confidence.availability === 'available',
            ...((input.metrics.confidence.score ?? input.metrics.confidence.confidenceScore) === undefined ? {} : { score: input.metrics.confidence.score ?? input.metrics.confidence.confidenceScore }),
            range: Object.freeze([0, 1] as const),
            status: input.metrics.confidence.availability,
            ...((input.metrics.confidence.label ?? input.metrics.confidence.confidenceLabel) === undefined ? {} : { level: input.metrics.confidence.label ?? input.metrics.confidence.confidenceLabel }),
            overrideApplied: input.metrics.confidence.overrideCount > 0,
            capApplied: input.metrics.confidence.capApplied,
            floorApplied: input.metrics.confidence.floorApplied ?? false,
            factorSummary: cloneSafe(input.metrics.confidence.summary) as TimelineSafeMetadata,
            diagnostics: findingsByCategory(findings, 'confidence'),
            recommendations: recommendationsByCategory(recommendations, 'confidence'),
          }),
          warnings: categoryWarnings(warnings, 'confidence'),
          sourceReferences: [refs.metrics, refs.diagnostics],
        }));
        add(createReportSection<ExecutionReportRetryData>({
          id: 'retries',
          status: metricCategoryStatusForSection(input.metrics, 'retry', input.metrics.retry.availability),
          availability: metricCategoryAvailabilityForSection(input.metrics, 'retry', input.metrics.retry.availability),
          available: input.metrics.retry.availability === 'available',
          summary: input.metrics.retry.availability === 'available' ? `${input.metrics.retry.retryCount} retry or recovery event(s) reported.` : 'Retry data is unavailable or not applicable.',
          data: Object.freeze({
            ...(input.metrics.retry.availability === 'unavailable' || input.metrics.retry.availability === 'omitted' ? {} : { totalRetries: input.metrics.retry.totalRetryCount }),
            ...(input.metrics.retry.availability === 'unavailable' || input.metrics.retry.availability === 'omitted' ? {} : { providerRetries: input.metrics.retry.providerRetryCount }),
            ...(input.metrics.retry.availability === 'unavailable' || input.metrics.retry.availability === 'omitted' ? {} : { parserRecoveries: input.metrics.retry.parserRecoveryCount }),
            ...(input.metrics.stages.length === 0 ? {} : { stageRetries: input.metrics.stages.reduce((total, stage) => total + stage.retryCount, 0) }),
            retryExhausted: input.metrics.retry.retryExhausted,
            recoveredAfterRetry: input.metrics.retry.retrySuccess,
            affectedStages: Object.freeze(input.metrics.stages.filter((stage) => stage.retryCount > 0).map((stage) => stage.stageId)),
            diagnostics: findingsByCategory(findings, 'retry'),
            recommendations: recommendationsByCategory(recommendations, 'retry'),
          }),
          warnings: categoryWarnings(warnings, 'retry'),
          sourceReferences: [refs.metrics, refs.diagnostics],
        }));
        add(createReportSection<ExecutionReportFallbackData>({
          id: 'fallback',
          status: metricCategoryStatusForSection(input.metrics, 'fallback', input.metrics.fallback.availability),
          availability: metricCategoryAvailabilityForSection(input.metrics, 'fallback', input.metrics.fallback.availability),
          available: input.metrics.fallback.availability === 'available',
          summary: input.metrics.fallback.activated ? 'Fallback was activated.' : 'Fallback was not activated or not applicable.',
          data: Object.freeze({
            activated: input.metrics.fallback.activated,
            ...(input.metrics.fallback.availability === 'unavailable' || input.metrics.fallback.availability === 'omitted' ? {} : { activationCount: input.metrics.fallback.activationCount }),
            ...((input.metrics.fallback.reasonCode ?? input.metrics.fallback.reason) === undefined ? {} : { trigger: input.metrics.fallback.reasonCode ?? input.metrics.fallback.reason }),
            ...(input.metrics.fallback.degradedMode === undefined ? {} : { fallbackType: input.metrics.fallback.degradedMode }),
            ...(input.metrics.fallback.terminalStatus === undefined ? {} : { fallbackOutcome: input.metrics.fallback.terminalStatus }),
            completed: input.metrics.fallback.completedAfterFallback,
            degradedExecution: input.metrics.fallback.activated && input.metrics.fallback.completedAfterFallback,
            affectedStages: Object.freeze([input.metrics.fallback.failedStage].filter((stage): stage is string => stage !== undefined)),
            diagnostics: findingsByCategory(findings, 'fallback'),
            recommendations: recommendationsByCategory(recommendations, 'fallback'),
          }),
          warnings: categoryWarnings(warnings, 'fallback'),
          sourceReferences: [refs.metrics, refs.diagnostics],
        }));
        add(createReportSection<ExecutionReportDiagnosticsData>({
          id: 'diagnostics',
          status: input.diagnostics.validation.valid ? input.diagnostics.summary.partial ? 'partial' : 'complete' : 'invalid',
          available: true,
          summary: `Diagnostics status is ${input.diagnostics.status}.`,
          data: Object.freeze({
            overallStatus: input.diagnostics.status,
            totalDiagnostics: input.diagnostics.summary.total,
            infoCount: input.diagnostics.summary.info,
            warningCount: input.diagnostics.summary.warnings,
            errorCount: input.diagnostics.summary.errors,
            criticalCount: input.diagnostics.summary.critical,
            ...(input.diagnostics.summary.highestSeverity === undefined ? {} : { highestSeverity: input.diagnostics.summary.highestSeverity }),
            affectedCategories: affectedCategories(findings),
            affectedStages: affectedStagesFromFindings(findings),
            findings,
            partial: input.diagnostics.summary.partial,
            valid: input.diagnostics.validation.valid,
          }),
          warnings: warnings.filter((warning) => warning.source === 'diagnostics'),
          sourceReferences: [refs.diagnostics],
        }));
        add(createReportSection<ExecutionReportRecommendationsData>({
          id: 'recommendations',
          status: policy.includeRecommendations ? 'complete' : 'omitted',
          available: policy.includeRecommendations,
          summary: policy.includeRecommendations ? `${recommendations.length} recommendation(s) projected.` : 'Recommendations omitted by report policy.',
          data: Object.freeze({
            total: recommendations.length,
            ...(highestPriority(recommendations) === undefined ? {} : { highestPriority: highestPriority(recommendations) }),
            recommendations,
            affectedCategories: Object.freeze([...new Set(recommendations.map((recommendation) => recommendation.category))]),
            affectedStages: Object.freeze([...new Set(recommendations.map((recommendation) => recommendation.stageId).filter((stage): stage is string => stage !== undefined))]),
          }),
          sourceReferences: [refs.diagnostics],
        }));
        add(createReportSection<ExecutionReportWarningsData>({
          id: 'warnings',
          status: warnings.length > 0 ? 'partial' : 'complete',
          available: policy.includeWarnings,
          summary: `${warnings.length} warning(s) collected from report sources.`,
          data: Object.freeze({ total: warnings.length, warnings: policy.includeWarnings ? warnings : Object.freeze([]) }),
          warnings,
          sourceReferences: [refs.timeline, refs.metrics, refs.diagnostics],
        }));
        add(createReportSection<ExecutionReportValidationData>({
          id: 'validation',
          status: validation.valid ? status === 'complete' ? 'complete' : 'partial' : 'invalid',
          available: policy.includeValidationDetails,
          summary: validation.valid ? 'Report validation passed.' : 'Report validation failed.',
          data: Object.freeze({
            valid: validation.valid,
            reportStatus: status,
            sourceConsistency: validation.sourceConsistency,
            timelineValid: input.timeline.validation.valid,
            metricsValid: input.metrics.validation.valid,
            diagnosticsValid: input.diagnostics.validation.valid,
            executionIdConsistent: sourceSummary.sourceConsistency === 'consistent',
            sectionsBuilt: validation.checkedSections,
            sectionsPartial: validation.partialSections,
            sectionsUnavailable: validation.unavailableSections,
            errorCount: validation.errors.length,
            warningCount: warnings.length,
            validationMessages: policy.includeValidationDetails ? Object.freeze(validation.errors.map((error) => error.message)) : Object.freeze([]),
          }),
          warnings: validation.warnings,
          sourceReferences: [refs.timeline, refs.metrics, refs.diagnostics],
        }));
        add(createReportSection({
          id: 'metadata',
          status: 'complete',
          available: policy.includeMetadata,
          summary: policy.includeMetadata ? 'Sanitized report metadata is available.' : 'Report metadata details omitted by policy.',
          data: policy.includeMetadata ? cloneSafe(metadataResult.metadata) as unknown as Record<string, unknown> : Object.freeze({ included: false }),
          sourceReferences: [sourceReference('metrics', input.metrics.executionId, input.metrics.schemaVersion, 'metadata')],
        }));
        return limitReportSections({ sections: orderReportSections(sections), policy, warnings: [] });
      };

      const preliminaryValidation = createExecutionReportValidation({ warnings, sourceConsistency: sourceSummary.sourceConsistency });
      const preliminarySections = buildSections(preliminaryStatus, preliminaryValidation);
      const preliminarySummary = createExecutionReportSummary({
        executionId: input.timeline.executionId,
        outcome,
        status: preliminaryStatus,
        metrics: input.metrics,
        diagnostics: input.diagnostics,
        executionDurationMs: input.timeline.executionSpan.durationMs,
        recommendationCount: recommendations.length,
        warningCount: warnings.length,
        dataCompleteness,
        valid: true,
      });
      const firstValidation = validateExecutionReportStructure({
        executionId: input.timeline.executionId,
        sections: preliminarySections,
        sourceSummary,
        summary: preliminarySummary,
        warnings,
        metadata: metadataResult.metadata,
        policy,
        unsafeValuesRemoved: metadataResult.unsafeValuesRemoved,
      });
      const finalStatus = reportStatusFromSourceSummary(sourceSummary, firstValidation.valid);
      const finalSections = buildSections(finalStatus, firstValidation);
      const finalSummary = createExecutionReportSummary({
        executionId: input.timeline.executionId,
        outcome,
        status: finalStatus,
        metrics: input.metrics,
        diagnostics: input.diagnostics,
        executionDurationMs: input.timeline.executionSpan.durationMs,
        recommendationCount: recommendations.length,
        warningCount: warnings.length,
        dataCompleteness,
        valid: firstValidation.valid,
      });
      const finalValidation = validateExecutionReportStructure({
        executionId: input.timeline.executionId,
        sections: finalSections,
        sourceSummary,
        summary: finalSummary,
        warnings,
        metadata: metadataResult.metadata,
        policy,
        unsafeValuesRemoved: metadataResult.unsafeValuesRemoved,
      });
      const snapshot = createExecutionReportSnapshot({
        schemaVersion,
        reportVersion,
        reportId,
        executionId: input.timeline.executionId,
        title,
        label,
        createdAt,
        status: reportStatusFromSourceSummary(sourceSummary, finalValidation.valid),
        outcome,
        summary: finalSummary.valid === finalValidation.valid ? finalSummary : createExecutionReportSummary({
          executionId: input.timeline.executionId,
          outcome,
          status: reportStatusFromSourceSummary(sourceSummary, finalValidation.valid),
          metrics: input.metrics,
          diagnostics: input.diagnostics,
          executionDurationMs: input.timeline.executionSpan.durationMs,
          recommendationCount: recommendations.length,
          warningCount: warnings.length,
          dataCompleteness,
          valid: finalValidation.valid,
        }),
        sections: finalSections,
        sourceSummary,
        warnings: deduplicateReportWarnings(warnings, policy.deduplicationMode).slice(0, policy.maximumWarnings),
        validation: finalValidation,
        metadata: metadataResult.metadata,
        freezeOutput: policy.freezeOutput,
      });
      return Object.freeze({ report: snapshot, validation: snapshot.validation, warnings: snapshot.warnings });
    } catch (error) {
      throw toExecutionReportError(error, {
        code: error instanceof ExecutionReportError ? error.code : 'REPORT_BUILD_FAILED',
        message: error instanceof Error ? error.message : 'Execution report build failed.',
        executionId: input.timeline?.executionId,
      });
    }
  }
}

export const createExecutionReportBuilder = (): ExecutionReportBuilder => new DefaultExecutionReportBuilder();
