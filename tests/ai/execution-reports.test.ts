import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  ExecutionReportError,
  OBSERVABILITY_EVENT_NAMES,
  createDiagnosticsService,
  createExecutionReportService,
  createExecutionReportValidator,
  createMetricsService,
  createTimelineService,
  getConfidence,
  getExecutionReportDiagnostics,
  getExecutionReportRecommendations,
  getExecutionReportSection,
  getExecutionReportStageReports,
  getFallback,
  getMetadata,
  getMetrics,
  getOverview,
  getProvider,
  getReportDiagnostics,
  getReportDiagnosticsBySeverity,
  getRetry,
  getSafety,
  getStages,
  getSummary,
  getTimeline,
  getTokens,
  getValidation,
  getWarnings,
  getWarningsBySource,
  hasCriticalReportDiagnostics,
  hasWarnings,
  isComplete,
  isExecutionReportComplete,
  isExecutionReportPartial,
  isReportHealthy,
  type EventPayload,
  type DiagnosticsSnapshot,
  type MetricsSnapshot,
  type ObservabilityEvent,
  type ObservabilityEventCategory,
  type ObservabilityEventName,
} from '../../src/ai/index.js';

const createdAt = '2026-07-29T10:00:00.000Z';

const timestamp = (sequence: number): string => new Date(Date.UTC(2026, 6, 29, 9, 0, sequence)).toISOString();

const categoryForName = (name: ObservabilityEventName): ObservabilityEventCategory => {
  if (name.includes('.execution.')) return name.endsWith('fallback_activated') ? 'fallback' : 'execution';
  if (name.includes('.stage.')) return 'stage';
  if (name.includes('.provider.')) return 'provider';
  if (name.includes('.parser.')) return 'parser';
  if (name.includes('.safety.')) return 'safety';
  if (name.includes('.enrichment.')) return 'enrichment';
  if (name.includes('.confidence.')) return 'confidence';
  return 'system';
};

const event = (details: {
  readonly name: ObservabilityEventName;
  readonly sequence: number;
  readonly executionId?: string;
  readonly payload?: EventPayload;
  readonly severity?: ObservabilityEvent['severity'];
  readonly metadata?: EventPayload;
}): ObservabilityEvent => Object.freeze({
  id: `evt_${details.executionId ?? 'exec'}_${details.sequence}`,
  name: details.name,
  version: '1.0',
  category: categoryForName(details.name),
  executionId: details.executionId ?? 'exec',
  sequence: details.sequence,
  timestamp: timestamp(details.sequence),
  source: 'execution-report-test',
  severity: details.severity ?? (details.name.endsWith('.failed') || details.name.endsWith('.rejected') ? 'error' : 'info'),
  payload: Object.freeze(details.payload ?? {}),
  metadata: Object.freeze(details.metadata ?? { traceLabel: 'safe-trace' }),
});

const stage = (name: ObservabilityEventName, sequence: number, stageId: string, payload: EventPayload = {}, executionId = 'exec'): ObservabilityEvent =>
  event({ name, sequence, executionId, payload: { stage: stageId, ...payload } });

const completeEvents = (executionId = 'exec'): readonly ObservabilityEvent[] => Object.freeze([
  event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, sequence: 0, executionId, payload: { mode: 'ai-enabled' } }),
  stage(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, 1, 'validate-input', {}, executionId),
  stage(OBSERVABILITY_EVENT_NAMES.STAGE_COMPLETED, 2, 'validate-input', { status: 'completed', durationMs: 1000, warningCount: 0 }, executionId),
  stage(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, 3, 'execute-provider', {}, executionId),
  event({ name: OBSERVABILITY_EVENT_NAMES.PROVIDER_RESOLVED, sequence: 4, executionId, payload: { providerId: 'test-ai' } }),
  event({ name: OBSERVABILITY_EVENT_NAMES.PROVIDER_COMPLETED, sequence: 5, executionId, payload: { providerId: 'test-ai', modelId: 'fake-model', durationMs: 3000, inputTokens: 5, outputTokens: 7, totalTokens: 12, retryCount: 0, success: true, rawResponse: 'hidden provider body' } }),
  stage(OBSERVABILITY_EVENT_NAMES.STAGE_COMPLETED, 6, 'execute-provider', { status: 'completed', durationMs: 3000, warningCount: 0 }, executionId),
  event({ name: OBSERVABILITY_EVENT_NAMES.SAFETY_POSTFLIGHT_COMPLETED, sequence: 7, executionId, payload: { stage: 'postflight', disposition: 'allow', passed: true, score: 1, threatCount: 0 } }),
  event({ name: OBSERVABILITY_EVENT_NAMES.CONFIDENCE_COMPLETED, sequence: 8, executionId, payload: { overallScore: 0.86, overallLabel: 'high', scoredSuggestions: 2, factorCount: 4, overrideCount: 0, capApplied: false, explanationAvailable: true } }),
  event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_COMPLETED, sequence: 9, executionId, payload: { status: 'completed', durationMs: 9000, warningCount: 0, issueCount: 0 } }),
]);

const fallbackEvents = (executionId = 'fallback'): readonly ObservabilityEvent[] => Object.freeze([
  event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, sequence: 0, executionId, payload: { mode: 'ai-enabled' } }),
  stage(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, 1, 'execute-provider', {}, executionId),
  event({ name: OBSERVABILITY_EVENT_NAMES.PROVIDER_FAILED, sequence: 2, executionId, payload: { providerId: 'test-ai', code: 'NETWORK_ERROR', retryable: true, timeout: false, stack: 'hidden stack' }, severity: 'error' }),
  stage(OBSERVABILITY_EVENT_NAMES.STAGE_FAILED, 3, 'execute-provider', { code: 'AI_PROVIDER_EXECUTION_FAILED', durationMs: 2000, retryable: true, fallbackAvailable: true }, executionId),
  event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_FALLBACK_ACTIVATED, sequence: 4, executionId, payload: { reason: 'provider failed', stage: 'execute-provider', degradedMode: 'deterministic', retryable: true, rawCause: 'hidden cause' } }),
  stage(OBSERVABILITY_EVENT_NAMES.STAGE_SKIPPED, 5, 'parse-response', { reason: 'provider failed', fallbackActivated: true }, executionId),
  event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_COMPLETED_WITH_WARNINGS, sequence: 6, executionId, payload: { status: 'deterministic-fallback', durationMs: 6000, warningCount: 1, issueCount: 1 } }),
]);

const buildReport = (events: readonly ObservabilityEvent[], options: { readonly timelineOnlyMetrics?: boolean; readonly metadata?: EventPayload } = {}) => {
  const timeline = createTimelineService().build(events, { createdAt }).timeline;
  const metrics = options.timelineOnlyMetrics
    ? createMetricsService().build(timeline, { createdAt }).metrics
    : createMetricsService().build(timeline, { events, createdAt }).metrics;
  const diagnostics = createDiagnosticsService({ clock: { now: () => new Date(createdAt) } }).build({ timeline, metrics, createdAt }).diagnostics;
  const report = createExecutionReportService({ clock: { now: () => new Date(createdAt) } }).build({
    timeline,
    metrics,
    diagnostics,
    metadata: options.metadata,
    title: 'Execution report',
    executionLabel: 'safe-label',
  }).report;
  return { timeline, metrics, diagnostics, report };
};

describe('AI observability execution reports Part 1', () => {
  it('builds a complete immutable execution report from timeline, metrics, and diagnostics snapshots', () => {
    const { timeline, metrics, diagnostics, report } = buildReport(completeEvents());
    const timelineJson = JSON.stringify(timeline);
    const metricsJson = JSON.stringify(metrics);
    const diagnosticsJson = JSON.stringify(diagnostics);

    assert.equal(report.executionId, 'exec');
    assert.equal(report.schemaVersion, '1.0');
    assert.equal(report.reportVersion, '1.0');
    assert.equal(report.createdAt, createdAt);
    assert.equal(report.status, 'complete');
    assert.equal(report.outcome, 'succeeded');
    assert.equal(report.summary.stageCount, metrics.execution.totalStages);
    assert.equal(report.sourceSummary.sourceConsistency, 'consistent');
    assert.equal(isExecutionReportComplete(report), true);
    assert.deepEqual(report.sections.map((section) => section.id), ['overview', 'lifecycle', 'timeline', 'stages', 'metrics', 'provider', 'tokens', 'safety', 'confidence', 'retries', 'fallback', 'diagnostics', 'recommendations', 'warnings', 'validation', 'metadata']);
    assert.equal(Object.isFrozen(report), true);
    assert.throws(() => { (report.sections as unknown as unknown[]).push({}); }, TypeError);
    assert.equal(JSON.stringify(timeline), timelineJson);
    assert.equal(JSON.stringify(metrics), metricsJson);
    assert.equal(JSON.stringify(diagnostics), diagnosticsJson);
  });

  it('keeps report identity deterministic and exposes query helpers', () => {
    const first = buildReport(completeEvents()).report;
    const second = buildReport(completeEvents()).report;
    const overview = getExecutionReportSection(first, 'overview');
    const stages = getExecutionReportStageReports(first);

    assert.equal(first.reportId, second.reportId);
    assert.equal(overview?.title, 'Overview');
    assert.equal(stages.some((stageReport) => stageReport.stageId === 'execute-provider'), true);
    assert.equal(getExecutionReportDiagnostics(first).length, first.summary.totalDiagnostics);
    assert.equal(getExecutionReportRecommendations(first).length, first.summary.recommendationCount);
  });

  it('rejects mismatched source execution IDs', () => {
    const leftTimeline = createTimelineService().build(completeEvents('left'), { createdAt }).timeline;
    const rightTimeline = createTimelineService().build(completeEvents('right'), { createdAt }).timeline;
    const rightMetrics = createMetricsService().build(rightTimeline, { events: completeEvents('right'), createdAt }).metrics;
    const rightDiagnostics = createDiagnosticsService().build({ timeline: rightTimeline, metrics: rightMetrics, createdAt }).diagnostics;

    assert.throws(
      () => createExecutionReportService().build(leftTimeline, rightMetrics, rightDiagnostics),
      (error: unknown) => error instanceof ExecutionReportError && error.code === 'REPORT_EXECUTION_ID_MISMATCH'
    );
  });

  it('represents partial availability without fabricating zero token values', () => {
    const { report } = buildReport(completeEvents(), { timelineOnlyMetrics: true });
    const tokens = getExecutionReportSection(report, 'tokens')?.data as { readonly available: boolean; readonly totalTokens?: number };

    assert.equal(report.status, 'partial');
    assert.equal(isExecutionReportPartial(report), true);
    assert.equal(tokens.available, false);
    assert.equal(tokens.totalTokens, undefined);
    assert.equal(getWarningsBySource(report, 'metrics').some((warning) => warning.code === 'METRICS_EVENT_UNAVAILABLE'), true);
  });

  it('projects diagnostics, fallback, and recommendations without rerunning actions', () => {
    const { report } = buildReport(fallbackEvents());
    const diagnostics = getExecutionReportDiagnostics(report);
    const fallback = getExecutionReportSection(report, 'fallback')?.data as { readonly activated: boolean; readonly completed: boolean };

    assert.equal(report.outcome, 'degraded');
    assert.equal(fallback.activated, true);
    assert.equal(fallback.completed, true);
    assert.equal(diagnostics.some((finding) => finding.ruleId === 'DIAG_PROVIDER_FAILED'), true);
    assert.equal(getExecutionReportRecommendations(report).length > 0, true);
  });

  it('sanitizes metadata and unsafe source details from serialized reports', () => {
    const { report } = buildReport(completeEvents(), {
      metadata: { correlationId: 'corr-1', apiKey: 'secret-value', rawPrompt: 'hidden prompt', nested: { authorization: 'Bearer secret-value', safe: true } },
    });
    const json = JSON.stringify(report);

    assert.equal(report.metadata.correlationId, 'corr-1');
    assert.equal('apiKey' in report.metadata.values, false);
    assert.equal(json.includes('secret-value'), false);
    assert.equal(json.includes('rawPrompt'), false);
    assert.equal(json.includes('authorization'), false);
    assert.equal(json.includes('hidden provider body'), false);
    assert.equal(json.includes('chainOfThought'), false);
  });

  it('supports policy omission, limits, injected clock, and parallel builds', async () => {
    const { timeline, metrics, diagnostics } = buildReport(completeEvents());
    const service = createExecutionReportService({ clock: { now: () => new Date('2026-07-29T11:00:00.000Z') } });
    const limited = service.build(timeline, metrics, diagnostics, {
      policy: { excludeSections: ['provider'], maximumTimelineEntries: 2 },
    }).report;
    const leftSources = buildReport(completeEvents('left'));
    const rightSources = buildReport(completeEvents('right'));
    const [left, right] = await Promise.all([
      Promise.resolve(service.build(leftSources.timeline, leftSources.metrics, leftSources.diagnostics).report),
      Promise.resolve(service.build(rightSources.timeline, rightSources.metrics, rightSources.diagnostics).report),
    ]);

    assert.equal(limited.createdAt, '2026-07-29T11:00:00.000Z');
    assert.equal(getExecutionReportSection(limited, 'provider'), undefined);
    assert.equal((getExecutionReportSection(limited, 'timeline')?.data as { readonly orderedEntries: readonly unknown[] }).orderedEntries.length, 2);
    assert.equal(limited.warnings.some((warning) => warning.code === 'REPORT_LIMIT_REACHED'), true);
    assert.equal(left.executionId, 'left');
    assert.equal(right.executionId, 'right');
    assert.throws(
      () => service.build(timeline, metrics, diagnostics, { policy: { excludeSections: ['warnings'] } }),
      ExecutionReportError
    );
  });
});

describe('AI observability execution reports Part 2 projection contracts', () => {
  it('uses Timeline as authoritative source for timing when Metrics conflicts', () => {
    const { timeline, metrics, diagnostics } = buildReport(completeEvents());
    const patchedMetrics = Object.freeze({
      ...metrics,
      execution: Object.freeze({ ...metrics.execution, durationMs: 999_999, startedAt: '2020-01-01T00:00:00.000Z' }),
    }) as MetricsSnapshot;
    const report = createExecutionReportService({ clock: { now: () => new Date(createdAt) } }).build(timeline, patchedMetrics, diagnostics).report;
    const overview = getOverview(report)?.data as { readonly durationMs?: number; readonly startedAt?: string };

    assert.equal(overview.durationMs, timeline.executionSpan.durationMs);
    assert.equal(overview.startedAt, timeline.executionSpan.startedAt);
    assert.equal(report.summary.executionDurationMs, timeline.executionSpan.durationMs);
  });

  it('tracks section availability distinctly from status for partial and unavailable sources', () => {
    const { report } = buildReport(completeEvents(), { timelineOnlyMetrics: true });

    assert.equal(report.status, 'partial');
    assert.equal(getMetrics(report)?.availability, 'partial');
    assert.equal(getTokens(report)?.availability, 'unavailable');
    assert.equal(getProvider(report)?.availability, 'partial');
    assert.equal(getRetry(report)?.availability === 'not-applicable' || getRetry(report)?.availability === 'partial', true);
    assert.equal(getValidation(report)?.sourceConsistency, 'consistent');
  });

  it('deduplicates projected diagnostics and rejects duplicates when configured', () => {
    const { timeline, metrics, diagnostics } = buildReport(fallbackEvents());
    const duplicate = diagnostics.diagnostics[0];
    assert(duplicate);
    const duplicateDiagnostics = Object.freeze({
      ...diagnostics,
      diagnostics: Object.freeze([...diagnostics.diagnostics, duplicate]),
      summary: Object.freeze({ ...diagnostics.summary, total: diagnostics.summary.total + 1 }),
    }) as DiagnosticsSnapshot;
    const service = createExecutionReportService({ clock: { now: () => new Date(createdAt) } });
    const report = service.build(timeline, metrics, duplicateDiagnostics).report;

    assert.equal(report.summary.totalDiagnostics, diagnostics.summary.total + 1);
    assert.equal(getReportDiagnostics(report).filter((finding) => finding.fingerprint === duplicate.fingerprint).length, 1);
    assert.equal(report.warnings.some((warning) => warning.code === 'REPORT_DIAGNOSTIC_OMITTED'), true);
    assert.throws(
      () => service.build(timeline, metrics, duplicateDiagnostics, { policy: { deduplicationMode: 'reject' } }),
      (error: unknown) => error instanceof ExecutionReportError && error.code === 'REPORT_SECTION_INVALID'
    );
  });

  it('applies limit modes for timeline, diagnostics, recommendations, evidence, metadata, tags, and sections', () => {
    const { timeline, metrics, diagnostics } = buildReport(fallbackEvents());
    const report = createExecutionReportService({ clock: { now: () => new Date(createdAt) } }).build(timeline, metrics, diagnostics, {
      metadata: { tags: ['a', 'b', 'c'], filePath: '/home/user/secret.txt', safe: 'ok' },
      policy: {
        maximumTimelineEntries: 2,
        maximumDiagnostics: 1,
        maximumRecommendations: 1,
        maximumEvidenceEntries: 1,
        maximumTags: 2,
        maximumSections: 12,
      },
    }).report;

    assert.equal((getTimeline(report)?.data as { readonly orderedEntries: readonly unknown[] }).orderedEntries.length, 2);
    assert.equal(getReportDiagnostics(report).length, 1);
    assert.equal(report.summary.recommendationCount, 1);
    assert.equal(getMetadata(report).tags.length, 2);
    assert.equal(JSON.stringify(report).includes('/home/user'), false);
    assert.equal(report.sections.length, 12);
    assert.equal(hasWarnings(report), true);
    assert.equal(report.warnings.some((warning) => warning.code === 'REPORT_METADATA_TRUNCATED'), true);
    assert.equal(report.warnings.some((warning) => warning.code === 'REPORT_LIMIT_REACHED' || warning.code === 'REPORT_DIAGNOSTIC_OMITTED' || warning.code === 'REPORT_RECOMMENDATION_OMITTED'), true);
    assert.throws(
      () => createExecutionReportService().build(timeline, metrics, diagnostics, { policy: { maximumTimelineEntries: 1, limitExceededMode: 'reject' } }),
      (error: unknown) => error instanceof ExecutionReportError && error.code === 'REPORT_LIMIT_EXCEEDED'
    );
  });

  it('exposes expanded read-only query helpers and validator facade', () => {
    const { report } = buildReport(fallbackEvents());
    const validator = createExecutionReportValidator();
    const validation = validator.validate(report);

    assert.equal(getSummary(report), report.summary);
    assert.equal(getTimeline(report)?.id, 'timeline');
    assert.equal(getStages(report).length > 0, true);
    assert.equal(getMetrics(report)?.id, 'metrics');
    assert.equal(getProvider(report)?.id, 'provider');
    assert.equal(getSafety(report)?.id, 'safety');
    assert.equal(getConfidence(report)?.id, 'confidence');
    assert.equal(getFallback(report)?.id, 'fallback');
    assert.equal(getWarnings(report), report.warnings);
    assert.equal(getValidation(report), report.validation);
    assert.equal(getReportDiagnosticsBySeverity(report, 'error').length > 0, true);
    assert.equal(hasCriticalReportDiagnostics(report), false);
    assert.equal(isReportHealthy(report), false);
    assert.equal(isComplete(report), false);
    assert.equal(validation.valid, report.validation.valid);
    assert.throws(() => { (getStages(report) as unknown as unknown[]).push({}); }, TypeError);
  });

  it('keeps parallel projection builds isolated with policy isolation', async () => {
    const left = buildReport(completeEvents('left'));
    const right = buildReport(fallbackEvents('right'));
    const service = createExecutionReportService({ clock: { now: () => new Date(createdAt) } });
    const [leftReport, rightReport] = await Promise.all([
      Promise.resolve(service.build(left.timeline, left.metrics, left.diagnostics, { policy: { maximumTimelineEntries: 2 } }).report),
      Promise.resolve(service.build(right.timeline, right.metrics, right.diagnostics, { policy: { maximumTimelineEntries: 4 } }).report),
    ]);

    assert.equal(leftReport.executionId, 'left');
    assert.equal(rightReport.executionId, 'right');
    assert.equal((getTimeline(leftReport)?.data as { readonly orderedEntries: readonly unknown[] }).orderedEntries.length, 2);
    assert.equal((getTimeline(rightReport)?.data as { readonly orderedEntries: readonly unknown[] }).orderedEntries.length, 4);
  });
});
