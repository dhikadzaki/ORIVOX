import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import * as ai from '../../src/ai/index.js';
import {
  ExecutionReportError,
  OBSERVABILITY_EVENT_NAMES,
  REPORT_SCHEMA_VERSION,
  REPORT_SECTION_ORDER,
  createDiagnosticsService,
  createExecutionReportBuilder,
  createExecutionReportService,
  createExecutionReportValidator,
  createMetricsService,
  createTimelineService,
  reportQuery,
  safeReportErrorMessage,
  toExecutionReportError,
  type Diagnostic,
  type DiagnosticsSnapshot,
  type EventPayload,
  type ExecutionReportBuildInput,
  type ExecutionReportBuildOptions,
  type ExecutionReportSnapshot,
  type ExecutionReportSectionId,
  type ExecutionReportSourceSummary,
  type ExecutionReportSummary,
  type ExecutionReportWarning,
  type MetricWarning,
  type MetricsSnapshot,
  type ObservabilityEvent,
  type ObservabilityEventCategory,
  type ObservabilityEventName,
  type StageReport,
  type TimelineSnapshot,
  type TimelineWarning,
} from '../../src/ai/index.js';

const createdAt = '2026-07-29T12:00:00.000Z';
const clock = Object.freeze({ now: () => new Date(createdAt) });

const timestamp = (sequence: number): string => new Date(Date.UTC(2026, 6, 29, 12, 0, sequence)).toISOString();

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
  source: 'execution-report-part3-test',
  severity: details.severity ?? (details.name.endsWith('.failed') || details.name.endsWith('.rejected') || details.name.endsWith('.timed_out') ? 'error' : 'info'),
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
  event({ name: OBSERVABILITY_EVENT_NAMES.PROVIDER_COMPLETED, sequence: 5, executionId, payload: { providerId: 'test-ai', modelId: 'fake-model', durationMs: 3000, inputTokens: 5, outputTokens: 7, cachedTokens: 2, reasoningTokens: 1, totalTokens: 15, retryCount: 0, success: true, rawResponse: 'hidden provider body' } }),
  stage(OBSERVABILITY_EVENT_NAMES.STAGE_COMPLETED, 6, 'execute-provider', { status: 'completed', durationMs: 3000, warningCount: 0 }, executionId),
  event({ name: OBSERVABILITY_EVENT_NAMES.SAFETY_POSTFLIGHT_COMPLETED, sequence: 7, executionId, payload: { stage: 'postflight', disposition: 'allow', passed: true, score: 1, threatCount: 0 } }),
  event({ name: OBSERVABILITY_EVENT_NAMES.CONFIDENCE_COMPLETED, sequence: 8, executionId, payload: { overallScore: 0.86, overallLabel: 'high', scoredSuggestions: 2, factorCount: 4, overrideCount: 0, capApplied: false, floorApplied: false, explanationAvailable: true } }),
  event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_COMPLETED, sequence: 9, executionId, payload: { status: 'completed', durationMs: 9000, warningCount: 0, issueCount: 0 } }),
]);

const failedEvents = (executionId = 'failed'): readonly ObservabilityEvent[] => Object.freeze([
  event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, sequence: 0, executionId, payload: { mode: 'ai-enabled' } }),
  stage(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, 1, 'execute-provider', {}, executionId),
  event({ name: OBSERVABILITY_EVENT_NAMES.PROVIDER_RESOLVED, sequence: 2, executionId, payload: { providerId: 'test-ai' } }),
  event({ name: OBSERVABILITY_EVENT_NAMES.PROVIDER_FAILED, sequence: 3, executionId, payload: { providerId: 'test-ai', code: 'AUTH_FAILED', retryable: false, timeout: false, stack: 'hidden stack' }, severity: 'error' }),
  stage(OBSERVABILITY_EVENT_NAMES.STAGE_FAILED, 4, 'execute-provider', { code: 'AI_PROVIDER_EXECUTION_FAILED', durationMs: 3000, retryable: false, fallbackAvailable: false }, executionId),
  event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_FAILED, sequence: 5, executionId, payload: { code: 'AI_PROVIDER_EXECUTION_FAILED', durationMs: 5000, warningCount: 0, issueCount: 1 }, severity: 'error' }),
]);

const cancelledEvents = (executionId = 'cancelled'): readonly ObservabilityEvent[] => Object.freeze([
  event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, sequence: 0, executionId, payload: { mode: 'ai-enabled' } }),
  stage(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, 1, 'execute-provider', {}, executionId),
  event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_CANCELLED, sequence: 2, executionId, payload: { code: 'AI_EXECUTION_CANCELLED', durationMs: 2000 }, severity: 'warning' }),
]);

const timedOutEvents = (executionId = 'timed-out'): readonly ObservabilityEvent[] => Object.freeze([
  event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, sequence: 0, executionId, payload: { mode: 'ai-enabled' } }),
  stage(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, 1, 'execute-provider', {}, executionId),
  event({ name: OBSERVABILITY_EVENT_NAMES.PROVIDER_TIMEOUT, sequence: 2, executionId, payload: { providerId: 'test-ai', code: 'TIMEOUT', timeout: true, stack: 'hidden stack' }, severity: 'error' }),
  event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_TIMED_OUT, sequence: 3, executionId, payload: { code: 'AI_EXECUTION_TIMEOUT', durationMs: 3000 }, severity: 'error' }),
]);

const fallbackEvents = (executionId = 'fallback'): readonly ObservabilityEvent[] => Object.freeze([
  event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, sequence: 0, executionId, payload: { mode: 'ai-enabled' } }),
  stage(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, 1, 'execute-provider', {}, executionId),
  event({ name: OBSERVABILITY_EVENT_NAMES.PROVIDER_FAILED, sequence: 2, executionId, payload: { providerId: 'test-ai', code: 'NETWORK_ERROR', retryable: true, timeout: false, stack: 'hidden stack' }, severity: 'error' }),
  event({ name: OBSERVABILITY_EVENT_NAMES.PROVIDER_RETRY, sequence: 3, executionId, payload: { providerId: 'test-ai', attempt: 2, retryable: true } }),
  stage(OBSERVABILITY_EVENT_NAMES.STAGE_FAILED, 4, 'execute-provider', { code: 'AI_PROVIDER_EXECUTION_FAILED', durationMs: 2000, retryable: true, fallbackAvailable: true }, executionId),
  event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_FALLBACK_ACTIVATED, sequence: 5, executionId, payload: { reason: 'provider failed', stage: 'execute-provider', degradedMode: 'deterministic', retryable: true, rawCause: 'hidden cause' } }),
  stage(OBSERVABILITY_EVENT_NAMES.STAGE_SKIPPED, 6, 'parse-response', { reason: 'provider failed', fallbackActivated: true }, executionId),
  event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_COMPLETED_WITH_WARNINGS, sequence: 7, executionId, payload: { status: 'deterministic-fallback', durationMs: 7000, warningCount: 1, issueCount: 1 } }),
]);

const deterministicEvents = (executionId = 'deterministic'): readonly ObservabilityEvent[] => Object.freeze([
  event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, sequence: 0, executionId, payload: { mode: 'deterministic-only' } }),
  stage(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, 1, 'deterministic-plan', {}, executionId),
  stage(OBSERVABILITY_EVENT_NAMES.STAGE_COMPLETED, 2, 'deterministic-plan', { status: 'completed', durationMs: 1000, warningCount: 0 }, executionId),
  event({ name: OBSERVABILITY_EVENT_NAMES.SAFETY_POSTFLIGHT_COMPLETED, sequence: 3, executionId, payload: { stage: 'postflight', disposition: 'allow', passed: true, score: 1, threatCount: 0 } }),
  event({ name: OBSERVABILITY_EVENT_NAMES.CONFIDENCE_COMPLETED, sequence: 4, executionId, payload: { overallScore: 0.74, overallLabel: 'medium', scoredSuggestions: 0, factorCount: 1, overrideCount: 0, capApplied: false, floorApplied: false } }),
  event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_COMPLETED, sequence: 5, executionId, payload: { status: 'completed', durationMs: 5000, warningCount: 0, issueCount: 0 } }),
]);

const parserRecoveryEvents = (executionId = 'parser-recovery'): readonly ObservabilityEvent[] => Object.freeze([
  ...completeEvents(executionId).slice(0, -1),
  event({ name: OBSERVABILITY_EVENT_NAMES.PARSER_STARTED, sequence: 10, executionId, payload: { stage: 'parse-response' } }),
  event({ name: OBSERVABILITY_EVENT_NAMES.PARSER_RECOVERED, sequence: 11, executionId, payload: { stage: 'parse-response', reason: 'json fence' }, severity: 'warning' }),
  event({ name: OBSERVABILITY_EVENT_NAMES.PARSER_RECOVERED, sequence: 12, executionId, payload: { stage: 'parse-response', reason: 'trailing comma' }, severity: 'warning' }),
  event({ name: OBSERVABILITY_EVENT_NAMES.PARSER_COMPLETED, sequence: 13, executionId, payload: { stage: 'parse-response', recovered: true } }),
  event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_COMPLETED_WITH_WARNINGS, sequence: 14, executionId, payload: { status: 'completed-with-warnings', durationMs: 14_000, warningCount: 2, issueCount: 2 } }),
]);

const buildSources = (events: readonly ObservabilityEvent[], options: { readonly timelineOnlyMetrics?: boolean } = {}) => {
  const timeline = createTimelineService().build(events, { createdAt }).timeline;
  const metrics = options.timelineOnlyMetrics
    ? createMetricsService().build(timeline, { createdAt }).metrics
    : createMetricsService().build(timeline, { events, createdAt }).metrics;
  const diagnostics = createDiagnosticsService({ clock }).build({ timeline, metrics, createdAt }).diagnostics;
  return { timeline, metrics, diagnostics };
};

const buildReportFromSources = (
  timeline: TimelineSnapshot,
  metrics: MetricsSnapshot,
  diagnostics: DiagnosticsSnapshot,
  options: ExecutionReportBuildOptions = {}
): ExecutionReportSnapshot => createExecutionReportService({ clock }).build(timeline, metrics, diagnostics, {
  title: 'Execution report',
  executionLabel: 'part3-safe-label',
  ...options,
}).report;

const buildReport = (events: readonly ObservabilityEvent[], options: { readonly timelineOnlyMetrics?: boolean } & ExecutionReportBuildOptions = {}) => {
  const { timeline, metrics, diagnostics } = buildSources(events, { timelineOnlyMetrics: options.timelineOnlyMetrics });
  return { timeline, metrics, diagnostics, report: buildReportFromSources(timeline, metrics, diagnostics, options) };
};

const expectReportError = (fn: () => unknown, code: ExecutionReportError['code']): void => {
  assert.throws(fn, (error: unknown) => {
    assert(error instanceof ExecutionReportError);
    assert.equal(error.code, code);
    const serialized = `${error.message} ${JSON.stringify(error.metadata)}`;
    assert.equal(serialized.includes('super-secret'), false);
    assert.equal(serialized.includes('/home/user'), false);
    return true;
  });
};

const cloneJson = (value: unknown): string => JSON.stringify(value);

const mandatorySections: readonly ExecutionReportSectionId[] = Object.freeze(['overview', 'lifecycle', 'metrics', 'diagnostics', 'warnings', 'validation', 'metadata']);

const assertCanonicalSections = (report: ExecutionReportSnapshot): void => {
  for (const sectionId of mandatorySections) assert(reportQuery.hasSection(report, sectionId));
  assert.deepEqual(report.sections.map((section) => section.id), REPORT_SECTION_ORDER.filter((sectionId) => reportQuery.hasSection(report, sectionId)));
  assert.deepEqual(report.sections.map((section) => section.order), report.sections.map((section) => REPORT_SECTION_ORDER.indexOf(section.id) + 1));
};

describe('AI observability execution reports Part 3 hardening', () => {
  it('verifies source snapshot contracts, public exports, serialization, and dependency boundaries', () => {
    const { timeline, metrics, diagnostics, report } = buildReport(completeEvents());
    const exported = ai as Readonly<Record<string, unknown>>;
    const reportDir = join(process.cwd(), 'src/ai/observability/reports');
    const previousDirs = ['events', 'timeline', 'metrics', 'diagnostics'];
    const nonObservabilityDirs = ['provider', 'parser', 'safety', 'confidence'];
    const reportSource = readdirSync(reportDir).filter((file) => file.endsWith('.ts')).map((file) => readFileSync(join(reportDir, file), 'utf8')).join('\n');

    assert.equal(timeline.schemaVersion, REPORT_SCHEMA_VERSION);
    assert.equal(metrics.schemaVersion, REPORT_SCHEMA_VERSION);
    assert.equal(diagnostics.schemaVersion, REPORT_SCHEMA_VERSION);
    assert.equal(timeline.executionId, metrics.executionId);
    assert.equal(metrics.executionId, diagnostics.executionId);
    assert(Array.isArray(timeline.warnings));
    assert(Array.isArray(metrics.warnings));
    assert(Array.isArray(diagnostics.warnings));
    assert.equal(typeof timeline.validation.valid, 'boolean');
    assert.equal(typeof metrics.validation.valid, 'boolean');
    assert.equal(typeof diagnostics.validation.valid, 'boolean');
    assert(Object.isFrozen(report));
    assert(Object.isFrozen(report.summary));
    assert(Object.isFrozen(report.sections));
    assert(Object.isFrozen(report.metadata));
    assert.doesNotThrow(() => JSON.stringify(report));
    assertCanonicalSections(report);
    assert.equal(exported.createExecutionReportService !== undefined, true);
    assert.equal(exported.reportQuery !== undefined, true);
    assert.equal(exported.createReportSection, undefined);
    assert.equal(exported.createExecutionReportSnapshot, undefined);
    assert.equal(exported.sanitizeReportMetadata, undefined);
    assert.equal(/from ['"]node:fs|from ['"]fs|writeFile|appendFile|createWriteStream/u.test(reportSource), false);
    assert.equal(/markdown|html|renderer|exporter/u.test(reportSource), false);
    assert.equal(/\bas any\b/u.test(reportSource), false);
    for (const dir of previousDirs) {
      const source = readdirSync(join(process.cwd(), 'src/ai/observability', dir))
        .filter((file) => file.endsWith('.ts'))
        .map((file) => readFileSync(join(process.cwd(), 'src/ai/observability', dir, file), 'utf8'))
        .join('\n');
      assert.equal(/reports\//u.test(source), false);
      assert.equal(/from ['"]\.\.\/reports|from ['"]\.\/reports/u.test(source), false);
    }
    for (const dir of nonObservabilityDirs) {
      const source = readdirSync(join(process.cwd(), 'src/ai', dir))
        .filter((file) => file.endsWith('.ts'))
        .map((file) => readFileSync(join(process.cwd(), 'src/ai', dir, file), 'utf8'))
        .join('\n');
      assert.equal(/observability\/reports|reports\//u.test(source), false);
    }
  });

  it('validates inputs, schema versions, policy failures, and safe typed errors', () => {
    const { timeline, metrics, diagnostics } = buildSources(completeEvents());
    const report = buildReportFromSources(timeline, metrics, diagnostics, { createdAt });
    const incompatibleTimeline = Object.freeze({ ...timeline, schemaVersion: '2.0' }) as TimelineSnapshot;
    const invalidMetrics = Object.freeze({
      ...metrics,
      validation: Object.freeze({ ...metrics.validation, valid: false, errors: Object.freeze([{ code: 'BAD', message: 'invalid metrics apiKey=super-secret' }]) }),
    }) as MetricsSnapshot;
    const safeWrapped = toExecutionReportError(new Error('apiKey=super-secret /home/user/private.txt'), { code: 'REPORT_BUILD_FAILED', message: 'fallback message' });

    assert.equal(report.createdAt, createdAt);
    expectReportError(() => createExecutionReportBuilder().build({ metrics, diagnostics } as unknown as ExecutionReportBuildInput), 'REPORT_SOURCE_REQUIRED');
    expectReportError(() => createExecutionReportService().build({ timeline: { executionId: 'x' }, metrics, diagnostics } as unknown as ExecutionReportBuildInput), 'REPORT_INPUT_INVALID');
    expectReportError(() => buildReportFromSources(incompatibleTimeline, metrics, diagnostics), 'REPORT_SCHEMA_INCOMPATIBLE');
    expectReportError(() => buildReportFromSources(timeline, metrics, diagnostics, { policy: { maximumTimelineEntries: 0 } }), 'REPORT_CONFIGURATION_ERROR');
    expectReportError(() => buildReportFromSources(timeline, metrics, diagnostics, { policy: { excludeSections: ['overview'] } }), 'REPORT_POLICY_INVALID');
    expectReportError(() => buildReportFromSources(timeline, invalidMetrics, diagnostics, { policy: { strictSourceValidation: true } }), 'REPORT_SOURCE_INVALID');
    assert.equal(safeWrapped.message.includes('super-secret'), false);
    assert.equal(safeReportErrorMessage('authorization=super-secret').includes('super-secret'), false);
  });

  it('builds reports for terminal execution outcomes and keeps complete report internals consistent', () => {
    const successful = buildReport(completeEvents()).report;
    const failed = buildReport(failedEvents()).report;
    const cancelled = buildReport(cancelledEvents()).report;
    const timedOut = buildReport(timedOutEvents()).report;
    const degraded = buildReport(fallbackEvents()).report;
    const deterministic = buildReport(deterministicEvents()).report;
    const reports = [successful, failed, cancelled, timedOut, degraded, deterministic];

    assert.equal(successful.status, 'complete');
    assert.equal(successful.outcome, 'succeeded');
    assert.equal(failed.outcome, 'failed');
    assert.equal(cancelled.outcome, 'cancelled');
    assert.equal(timedOut.outcome, 'timed-out');
    assert.equal(degraded.outcome, 'degraded');
    assert.equal(deterministic.outcome, 'succeeded');
    assert.equal(reportQuery.getProvider(deterministic)?.availability, 'not-applicable');
    for (const report of reports) {
      const overview = reportQuery.getOverview(report)?.data as { readonly warningCount: number; readonly recommendationCount: number; readonly dataCompleteness: string };
      assertCanonicalSections(report);
      assert.equal(report.sourceSummary.sourceConsistency, 'consistent');
      assert.equal(report.validation.sourceConsistency, 'consistent');
      assert.equal(overview.warningCount, report.warnings.length);
      assert.equal(overview.recommendationCount, report.summary.recommendationCount);
      assert.equal(overview.dataCompleteness, report.summary.dataCompleteness);
      assert.doesNotThrow(() => JSON.stringify(report));
    }
  });

  it('handles permitted partial reports and equivalent strict-policy rejection', () => {
    const { timeline, metrics, diagnostics, report } = buildReport(completeEvents(), {
      timelineOnlyMetrics: true,
      metadata: { tags: ['a', 'b', 'c'], rawPrompt: 'hidden prompt', safe: 'ok' },
      policy: { maximumTags: 2, maximumDiagnostics: 1, maximumRecommendations: 1, includeDiagnosticEvidence: false },
    });
    const tokens = reportQuery.getTokens(report)?.data as { readonly totalTokens?: number; readonly available: boolean };
    const diagnosticsData = reportQuery.getSection(report, 'diagnostics')?.data as { readonly findings: readonly Diagnostic[]; readonly partial: boolean };

    assert.equal(report.status, 'partial');
    assert.equal(reportQuery.getMetrics(report)?.availability, 'partial');
    assert.equal(reportQuery.getTokens(report)?.availability, 'unavailable');
    assert.equal(tokens.available, false);
    assert.equal(tokens.totalTokens, undefined);
    assert.equal(report.metadata.tags.length, 2);
    assert.equal(JSON.stringify(report).includes('hidden prompt'), false);
    assert.equal(diagnosticsData.findings.every((finding) => finding.evidence.length === 0), true);
    assert.equal(report.validation.partialSections.length > 0 || report.validation.unavailableSections.length > 0, true);
    assert.equal(report.warnings.some((warning) => warning.source === 'metrics'), true);
    expectReportError(() => buildReportFromSources(timeline, metrics, diagnostics, { policy: { allowPartialReport: false } }), 'REPORT_SOURCE_INVALID');
  });

  it('projects overview, lifecycle, timeline, and source precedence without recalculating source truth', () => {
    const { timeline, metrics, diagnostics } = buildSources(completeEvents());
    const conflictingMetrics = Object.freeze({
      ...metrics,
      execution: Object.freeze({ ...metrics.execution, durationMs: 123_456, startedAt: '2020-01-01T00:00:00.000Z' }),
      provider: Object.freeze({ ...metrics.provider, latencyMs: 42, metadata: Object.freeze({ latencyMs: 9999 }) }),
    }) as MetricsSnapshot;
    const report = buildReportFromSources(timeline, conflictingMetrics, diagnostics, { policy: { maximumTimelineEntries: 2 } });
    const overview = reportQuery.getOverview(report)?.data as { readonly durationMs?: number; readonly providerUsed?: string; readonly modelUsed?: string };
    const provider = reportQuery.getProvider(report)?.data as { readonly latencyMs?: number; readonly providerId?: string; readonly modelId?: string };
    const timelineData = reportQuery.getTimeline(report)?.data as { readonly orderedEntries: readonly { readonly sequence: number }[]; readonly terminalEntry?: { readonly sequence: number } };

    assert.equal(overview.durationMs, timeline.executionSpan.durationMs);
    assert.equal(report.summary.executionDurationMs, timeline.executionSpan.durationMs);
    assert.equal(provider.latencyMs, 42);
    assert.equal(provider.providerId, metrics.provider.providerId);
    assert.equal(provider.modelId, metrics.provider.modelId);
    assert.deepEqual(timelineData.orderedEntries.map((entry) => entry.sequence), [0, 9]);
    assert.equal(timelineData.terminalEntry?.sequence, 9);
    assert.equal(report.warnings.some((warning) => warning.code === 'REPORT_TIMELINE_TRUNCATED'), true);
  });

  it('projects stage reports by observed occurrence without collapsing edge states', () => {
    const { timeline, metrics, diagnostics } = buildSources(fallbackEvents());
    const firstStage = metrics.stages[0];
    assert(firstStage);
    const patchedMetrics = Object.freeze({
      ...metrics,
      execution: Object.freeze({ ...metrics.execution, totalStages: metrics.execution.totalStages + 3, skippedStages: metrics.execution.skippedStages + 1, cancelledStages: 1, timedOutStages: 1 }),
      stages: Object.freeze([
        ...metrics.stages,
        Object.freeze({ ...firstStage, stageId: 'repeat-stage', stageName: 'repeat-stage', occurrence: 1, status: 'cancelled', durationMs: undefined, warningCount: 1, failureCode: 'CANCELLED_SAFE', skipped: false }),
        Object.freeze({ ...firstStage, stageId: 'repeat-stage', stageName: 'repeat-stage', occurrence: 2, status: 'timed-out', durationMs: undefined, warningCount: 2, failureCode: 'TIMEOUT_SAFE', skipped: false }),
        Object.freeze({ ...firstStage, stageId: 'skipped-stage', stageName: 'skipped-stage', occurrence: 1, status: 'skipped', durationMs: undefined, warningCount: 0, skipped: true }),
      ]),
    }) as MetricsSnapshot;
    const report = buildReportFromSources(timeline, patchedMetrics, diagnostics);
    const repeatStages = reportQuery.getStageById(report, 'repeat-stage');
    const skipped = reportQuery.getStageOccurrence(report, 'skipped-stage', 1);

    assert.equal(repeatStages.length, 2);
    assert.equal(repeatStages[0]?.durationMs, undefined);
    assert.equal(repeatStages[1]?.status, 'timed-out');
    assert.equal(skipped?.skipped, true);
    assert.equal(skipped?.status, 'skipped');
    assert.equal(report.summary.skippedStageCount, patchedMetrics.execution.skippedStages);
    assert.throws(() => { (repeatStages as StageReport[]).push(repeatStages[0] as StageReport); }, TypeError);
  });

  it('covers metrics, provider, tokens, safety, confidence, retry, and fallback availability states', () => {
    const { timeline, metrics, diagnostics } = buildSources(parserRecoveryEvents());
    const patchedMetrics = Object.freeze({
      ...metrics,
      status: 'invalid',
      availability: Object.freeze({ ...metrics.availability, provider: 'not-applicable', token: 'invalid', confidence: 'unavailable', retry: 'available', fallback: 'not-applicable' }),
      provider: Object.freeze({ ...metrics.provider, availability: 'not-applicable', providerId: 'safe-provider', modelId: undefined, executed: false, status: 'unavailable' }),
      tokens: Object.freeze({ ...metrics.tokens, availability: 'invalid', inputTokens: -1, outputTokens: 2, totalTokens: 1, providerReported: true, consistency: 'inconsistent' }),
      confidence: Object.freeze({ ...metrics.confidence, availability: 'unavailable', score: undefined, confidenceScore: undefined, overrideCount: 1, capApplied: true, floorApplied: true }),
      retry: Object.freeze({ ...metrics.retry, availability: 'available', totalRetryCount: 3, providerRetryCount: 1, parserRecoveryCount: 2, retryCount: 3, retryExhausted: true, retrySuccess: false, retryFailure: true }),
      fallback: Object.freeze({ ...metrics.fallback, availability: 'not-applicable', activated: false, activationCount: 0, completedAfterFallback: false }),
      validation: Object.freeze({ ...metrics.validation, valid: false, invalidCategories: Object.freeze([...metrics.validation.invalidCategories, 'token']) }),
    }) as MetricsSnapshot;
    const report = buildReportFromSources(timeline, patchedMetrics, diagnostics);
    const metricsSection = reportQuery.getMetrics(report)?.data as { readonly tokens: { readonly availability: string; readonly sourceValidationState: string }; readonly retry: { readonly availability: string; readonly sourceValidationState: string } };
    const tokens = reportQuery.getTokens(report)?.data as { readonly inputTokens?: number; readonly consistencyStatus: string };
    const confidence = reportQuery.getConfidence(report)?.data as { readonly available: boolean; readonly overrideApplied: boolean; readonly capApplied: boolean; readonly floorApplied: boolean };
    const retry = reportQuery.getRetries(report)?.data as { readonly totalRetries?: number; readonly parserRecoveries?: number; readonly retryExhausted: boolean };
    const fallback = reportQuery.getFallback(report)?.data as { readonly activated: boolean; readonly completed: boolean };

    assert.equal(reportQuery.getProvider(report)?.availability, 'not-applicable');
    assert.equal(reportQuery.getTokens(report)?.availability, 'invalid');
    assert.equal(metricsSection.tokens.sourceValidationState, 'invalid');
    assert.equal(metricsSection.retry.availability, 'available');
    assert.equal(metricsSection.retry.sourceValidationState, 'unknown');
    assert.equal(tokens.inputTokens, -1);
    assert.equal(tokens.consistencyStatus, 'inconsistent');
    assert.equal(confidence.available, false);
    assert.equal(confidence.overrideApplied, true);
    assert.equal(confidence.capApplied, true);
    assert.equal(confidence.floorApplied, true);
    assert.equal(retry.totalRetries, 3);
    assert.equal(retry.parserRecoveries, 2);
    assert.equal(retry.retryExhausted, true);
    assert.equal(fallback.activated, false);
    assert.equal(fallback.completed, false);
    assert.equal(JSON.stringify(report).includes('currency'), false);
    assert.equal(JSON.stringify(report).includes('price'), false);
  });

  it('sanitizes diagnostics, recommendations, warnings, timeline metadata, and arbitrary metadata inputs', () => {
    const { timeline, metrics, diagnostics } = buildSources(fallbackEvents());
    const unsafeWarning: TimelineWarning = Object.freeze({ code: 'TIMELINE_UNKNOWN_EVENT', message: 'apiKey=super-secret rawPrompt=hidden', metadata: { authorization: 'Bearer super-secret', safe: 'ok' } });
    const metricWarning: MetricWarning = Object.freeze({ code: 'METRICS_UNKNOWN_EVENT', message: 'stack=super-secret', metadata: { cwd: '/home/user/project', safeMetric: true } });
    const baseDiagnostic = diagnostics.diagnostics[0];
    assert(baseDiagnostic);
    const unsafeDiagnostic: Diagnostic = Object.freeze({
      ...baseDiagnostic,
      title: 'rawPrompt=super-secret',
      summary: 'authorization=super-secret',
      evidence: Object.freeze([{ label: 'apiKey', value: 'super-secret', source: 'metrics' as const, stageId: 'execute-provider', providerId: 'provider-secret' }]),
      recommendations: Object.freeze([{ code: 'authorization=super-secret', title: 'rawResponse=super-secret', description: 'chainOfThought=super-secret', priority: 'high' as const, category: 'provider' as const, relatedRuleId: 'secret-rule' }]),
      metadata: Object.freeze({ rawProviderResponse: 'super-secret' }),
    });
    const patchedTimeline = Object.freeze({
      ...timeline,
      entries: Object.freeze(timeline.entries.map((entry, index) => index === 0 ? Object.freeze({ ...entry, metadata: Object.freeze({ rawResponse: 'super-secret', safe: 'ok' }) }) : entry)),
      warnings: Object.freeze([...timeline.warnings, unsafeWarning]),
    }) as TimelineSnapshot;
    const patchedMetrics = Object.freeze({ ...metrics, warnings: Object.freeze([...metrics.warnings, metricWarning]) }) as MetricsSnapshot;
    const patchedDiagnostics = Object.freeze({
      ...diagnostics,
      diagnostics: Object.freeze([unsafeDiagnostic]),
      summary: Object.freeze({ ...diagnostics.summary, total: 1, warnings: 1, errors: 0, critical: 0, highestSeverity: unsafeDiagnostic.severity }),
      warnings: Object.freeze([...diagnostics.warnings, Object.freeze({ code: 'DIAGNOSTICS_EVIDENCE_UNSAFE', message: 'responseBody=super-secret', category: 'provider', ruleId: 'secret-rule', metadata: { processEnv: 'super-secret' } })]),
    }) as DiagnosticsSnapshot;
    const cyclic: Record<string, unknown> = { safe: 'ok', apiKey: 'super-secret', nested: { refreshToken: 'super-secret' }, values: [1, Number.NaN, () => 'unsafe'] };
    cyclic.self = cyclic;
    class UnsafeGetter {
      get rawPrompt(): string {
        throw new Error('getter should not run');
      }
    }
    const report = buildReportFromSources(patchedTimeline, patchedMetrics, patchedDiagnostics, {
      metadata: { cyclic: cyclic as EventPayload, instance: new UnsafeGetter() as unknown as EventPayload, path: '/home/user/private.txt', safe: 'ok' },
    });
    const json = JSON.stringify(report);

    assert.equal(json.includes('super-secret'), false);
    assert.equal(json.includes('/home/user'), false);
    assert.equal(json.includes('rawPrompt'), false);
    assert.equal(json.includes('rawProviderResponse'), false);
    assert.equal(json.includes('chainOfThought'), false);
    assert.equal(report.warnings.some((warning) => warning.message === 'Report warning was sanitized.'), true);
    assert.equal(reportQuery.getDiagnostics(report).every((finding) => finding.title !== 'rawPrompt=super-secret'), true);
    assert.equal(report.validation.serializationSafe, true);
  });

  it('validates summaries, source summaries, warnings, and malformed report structures descriptively', () => {
    const { report } = buildReport(fallbackEvents());
    const validator = createExecutionReportValidator();
    const validationData = reportQuery.getSection(report, 'validation')?.data as { readonly warningCount: number; readonly sectionsPartial: readonly string[]; readonly sectionsUnavailable: readonly string[] };
    const warningsData = reportQuery.getSection(report, 'warnings')?.data as { readonly total: number; readonly warnings: readonly ExecutionReportWarning[] };
    const badSummary = Object.freeze({ ...report.summary, totalDiagnostics: report.summary.totalDiagnostics + 1 }) as ExecutionReportSummary;
    const duplicatedSectionReport = Object.freeze({ ...report, sections: Object.freeze([...report.sections, report.sections[0]]) }) as ExecutionReportSnapshot;
    const invalidOrderReport = Object.freeze({ ...report, sections: Object.freeze([...report.sections].reverse()) }) as ExecutionReportSnapshot;
    const badSummaryReport = Object.freeze({ ...report, summary: badSummary }) as ExecutionReportSnapshot;
    const badSourceSummary = Object.freeze({ ...report.sourceSummary, sourceConsistency: 'mismatch', sourceExecutionIds: Object.freeze(['left', 'right']) }) as ExecutionReportSourceSummary;
    const badSourceReport = Object.freeze({ ...report, sourceSummary: badSourceSummary }) as ExecutionReportSnapshot;

    assert.equal(report.summary.warningCount, report.warnings.length);
    assert.equal(report.summary.recommendationCount, reportQuery.getRecommendations(report).length);
    assert.equal(report.summary.totalDiagnostics, reportQuery.getDiagnostics(report).length);
    assert.equal(warningsData.total, report.warnings.length);
    assert.equal(warningsData.warnings.length, report.warnings.length);
    assert.equal(validationData.warningCount, report.warnings.length);
    assert.deepEqual(validationData.sectionsPartial, report.validation.partialSections);
    assert.deepEqual(validationData.sectionsUnavailable, report.validation.unavailableSections);
    assert.equal(validator.validate(duplicatedSectionReport).valid, false);
    assert.equal(validator.validate(invalidOrderReport).valid, false);
    assert.equal(validator.validate(badSummaryReport).valid, false);
    assert.equal(validator.validate(badSourceReport).valid, false);
  });

  it('applies policy limits, deduplication modes, deterministic serialization, and immutable input/output isolation', async () => {
    const { timeline, metrics, diagnostics } = buildSources(fallbackEvents());
    const sourceBefore = [cloneJson(timeline), cloneJson(metrics), cloneJson(diagnostics)];
    const duplicateDiagnostic = diagnostics.diagnostics[0];
    assert(duplicateDiagnostic);
    const duplicateDiagnostics = Object.freeze({
      ...diagnostics,
      diagnostics: Object.freeze([...diagnostics.diagnostics, duplicateDiagnostic]),
      summary: Object.freeze({ ...diagnostics.summary, total: diagnostics.summary.total + 1 }),
      warnings: Object.freeze([...diagnostics.warnings, ...diagnostics.warnings]),
    }) as DiagnosticsSnapshot;
    const service = createExecutionReportService({ clock });
    const first = service.build(timeline, metrics, duplicateDiagnostics, {
      metadata: { tags: ['same', 'same', 'bounded'], safe: 'ok' },
      policy: {
        maximumSections: REPORT_SECTION_ORDER.length,
        maximumTimelineEntries: 2,
        maximumStageReports: 1,
        maximumDiagnostics: 1,
        maximumRecommendations: 1,
        maximumWarnings: 4,
        maximumEvidenceEntries: 1,
        maximumMetadataEntries: 2,
        maximumSummaryLength: 80,
        deduplicationMode: 'merge-safe',
      },
    }).report;
    const second = service.build(timeline, metrics, duplicateDiagnostics, {
      metadata: { tags: ['same', 'same', 'bounded'], safe: 'ok' },
      policy: {
        maximumSections: REPORT_SECTION_ORDER.length,
        maximumTimelineEntries: 2,
        maximumStageReports: 1,
        maximumDiagnostics: 1,
        maximumRecommendations: 1,
        maximumWarnings: 4,
        maximumEvidenceEntries: 1,
        maximumMetadataEntries: 2,
        maximumSummaryLength: 80,
        deduplicationMode: 'merge-safe',
      },
    }).report;
    const sectionLimited = service.build(timeline, metrics, duplicateDiagnostics, { policy: { maximumSections: 12 } }).report;
    const [left, right, rejected] = await Promise.allSettled([
      Promise.resolve(service.build(buildSources(completeEvents('parallel-left')).timeline, buildSources(completeEvents('parallel-left')).metrics, buildSources(completeEvents('parallel-left')).diagnostics, { metadata: { correlationId: 'left' } }).report),
      Promise.resolve(service.build(buildSources(fallbackEvents('parallel-right')).timeline, buildSources(fallbackEvents('parallel-right')).metrics, buildSources(fallbackEvents('parallel-right')).diagnostics, { metadata: { correlationId: 'right' }, policy: { maximumTimelineEntries: 3 } }).report),
      Promise.resolve().then(() => service.build(timeline, metrics, duplicateDiagnostics, { policy: { deduplicationMode: 'reject' } }).report),
    ]);

    assert.equal(JSON.stringify(first), JSON.stringify(second));
    assert.equal(first.sections.length, REPORT_SECTION_ORDER.length);
    assert.equal(sectionLimited.sections.length, 12);
    assert.equal(sectionLimited.warnings.some((warning) => warning.code === 'REPORT_LIMIT_REACHED'), true);
    assert.equal((reportQuery.getTimeline(first)?.data as { readonly orderedEntries: readonly unknown[] }).orderedEntries.length, 2);
    assert.equal(reportQuery.getStages(first).length, 1);
    assert.equal(reportQuery.getDiagnostics(first).length, 1);
    assert.equal(reportQuery.getRecommendations(first).length, 1);
    assert.equal(first.warnings.length <= 4, true);
    assert.equal(first.warnings.some((warning) => warning.code === 'REPORT_WARNING_OMITTED'), true);
    assert.equal(first.metadata.tags.length, 3);
    assert.equal(cloneJson(timeline), sourceBefore[0]);
    assert.equal(cloneJson(metrics), sourceBefore[1]);
    assert.equal(cloneJson(diagnostics), sourceBefore[2]);
    assert.throws(() => { (first.sections as unknown as unknown[]).push(first.sections[0]); }, TypeError);
    assert.equal(left.status, 'fulfilled');
    assert.equal(right.status, 'fulfilled');
    assert.equal(rejected.status, 'rejected');
    if (left.status === 'fulfilled' && right.status === 'fulfilled') {
      assert.equal(left.value.executionId, 'parallel-left');
      assert.equal(right.value.executionId, 'parallel-right');
      assert.equal(left.value.metadata.correlationId, 'left');
      assert.equal(right.value.metadata.correlationId, 'right');
      assert.notEqual(left.value.reportId, right.value.reportId);
    }
  });

  it('exposes the read-only query API without hidden source dependencies or mutation', () => {
    const { report } = buildReport(fallbackEvents());

    assert.equal(reportQuery.getOverview(report)?.id, 'overview');
    assert.equal(reportQuery.getLifecycle(report)?.id, 'lifecycle');
    assert.equal(reportQuery.getTimeline(report)?.id, 'timeline');
    assert.equal(reportQuery.getMetrics(report)?.id, 'metrics');
    assert.equal(reportQuery.getProvider(report)?.id, 'provider');
    assert.equal(reportQuery.getTokens(report)?.id, 'tokens');
    assert.equal(reportQuery.getSafety(report)?.id, 'safety');
    assert.equal(reportQuery.getConfidence(report)?.id, 'confidence');
    assert.equal(reportQuery.getRetry(report)?.id, 'retries');
    assert.equal(reportQuery.getRetries(report)?.id, 'retries');
    assert.equal(reportQuery.getFallback(report)?.id, 'fallback');
    assert.equal(reportQuery.getWarnings(report), report.warnings);
    assert.equal(reportQuery.getValidation(report), report.validation);
    assert.equal(reportQuery.getSummary(report), report.summary);
    assert.equal(reportQuery.getMetadata(report), report.metadata);
    assert.equal(reportQuery.hasSection(report, 'metadata'), true);
    assert.equal(reportQuery.hasSection(report, 'provider'), true);
    assert.equal(reportQuery.hasWarnings(report), report.warnings.length > 0);
    assert.equal(reportQuery.hasCriticalDiagnostics(report), reportQuery.getDiagnostics(report).some((finding) => finding.severity === 'critical'));
    assert.equal(reportQuery.isComplete(report), report.status === 'complete' && report.validation.valid);
    assert.equal(reportQuery.isPartial(report), report.status === 'partial');
    assert.equal(reportQuery.isInvalid(report), report.status === 'invalid' || !report.validation.valid);
    assert.equal(reportQuery.isHealthy(report), report.validation.valid && report.status === 'complete' && report.summary.diagnosticsStatus === 'healthy');
    assert.equal(reportQuery.getStageOccurrence(report, 'missing', 1), undefined);
    assert.throws(() => { (reportQuery.getStages(report) as StageReport[]).push(reportQuery.getStages(report)[0] as StageReport); }, TypeError);
  });
});
