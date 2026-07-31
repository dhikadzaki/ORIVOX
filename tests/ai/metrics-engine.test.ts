import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  MetricsError,
  OBSERVABILITY_EVENT_NAMES,
  createMetricsService,
  createTimelineService,
  getFailedStageMetrics,
  getProviderMetrics,
  getSkippedStageMetrics,
  getSlowestStageMetric,
  getStageMetricById,
  getUnavailableCategories,
  hasFallback,
  hasTokenUsage,
  isMetricAvailable,
  type EventPayload,
  type ObservabilityEvent,
  type ObservabilityEventCategory,
  type ObservabilityEventName,
} from '../../src/ai/index.js';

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
  readonly timestamp?: string;
  readonly executionId?: string;
  readonly payload?: EventPayload;
}): ObservabilityEvent => Object.freeze({
  id: `evt_${details.executionId ?? 'exec'}_${details.sequence}`,
  name: details.name,
  version: '1.0',
  category: categoryForName(details.name),
  executionId: details.executionId ?? 'exec',
  sequence: details.sequence,
  timestamp: details.timestamp ?? `2026-07-28T14:00:${details.sequence.toString().padStart(2, '0')}.000Z`,
  source: 'test',
  severity: details.name.endsWith('.failed') || details.name.endsWith('.rejected') ? 'error' : 'info',
  payload: Object.freeze(details.payload ?? {}),
  metadata: Object.freeze({ traceLabel: 'safe', authorization: '[REDACTED]' }),
});

const stage = (name: ObservabilityEventName, sequence: number, stageId: string, payload: EventPayload = {}): ObservabilityEvent =>
  event({ name, sequence, payload: { stage: stageId, ...payload } });

const successfulEvents = (): readonly ObservabilityEvent[] => Object.freeze([
  event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, sequence: 0, payload: { mode: 'ai-enabled' } }),
  stage(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, 1, 'validate-input'),
  stage(OBSERVABILITY_EVENT_NAMES.STAGE_COMPLETED, 2, 'validate-input', { status: 'completed', durationMs: 1, warningCount: 0 }),
  stage(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, 3, 'preflight-safety'),
  event({ name: OBSERVABILITY_EVENT_NAMES.SAFETY_PREFLIGHT_COMPLETED, sequence: 4, payload: { stage: 'preflight', disposition: 'allow', passed: true, score: 1, threatCount: 0 } }),
  stage(OBSERVABILITY_EVENT_NAMES.STAGE_COMPLETED, 5, 'preflight-safety', { status: 'completed', durationMs: 2, warningCount: 0 }),
  stage(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, 6, 'execute-provider'),
  event({ name: OBSERVABILITY_EVENT_NAMES.PROVIDER_RESOLVED, sequence: 7, payload: { providerId: 'test-ai', capabilityCount: 1 } }),
  event({ name: OBSERVABILITY_EVENT_NAMES.PROVIDER_RETRY, sequence: 8, payload: { providerId: 'test-ai', retryable: true } }),
  event({ name: OBSERVABILITY_EVENT_NAMES.PROVIDER_COMPLETED, sequence: 9, payload: { providerId: 'test-ai', modelId: 'fake-model', durationMs: 10, inputTokens: 11, outputTokens: 12, cachedTokens: 2, reasoningTokens: 3, totalTokens: 23, finishReason: 'stop', retryCount: 1, success: true, rawResponse: 'secret response' } }),
  stage(OBSERVABILITY_EVENT_NAMES.STAGE_COMPLETED, 10, 'execute-provider', { status: 'completed', durationMs: 10, warningCount: 0 }),
  stage(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, 11, 'parse-response'),
  event({ name: OBSERVABILITY_EVENT_NAMES.PARSER_RECOVERED, sequence: 12, payload: { recoveredIssueCount: 1 } }),
  event({ name: OBSERVABILITY_EVENT_NAMES.PARSER_COMPLETED, sequence: 13, payload: { success: true, outputSizeBytes: 128, warningCount: 1, recoveredIssueCount: 1 } }),
  stage(OBSERVABILITY_EVENT_NAMES.STAGE_COMPLETED, 14, 'parse-response', { status: 'completed-with-warnings', durationMs: 3, warningCount: 1 }),
  stage(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, 15, 'postflight-safety'),
  event({ name: OBSERVABILITY_EVENT_NAMES.SAFETY_POSTFLIGHT_COMPLETED, sequence: 16, payload: { stage: 'postflight', disposition: 'allow-with-warning', passed: true, score: 0.8, threatCount: 1, groundingStatus: 'partially-grounded' } }),
  stage(OBSERVABILITY_EVENT_NAMES.STAGE_COMPLETED, 17, 'postflight-safety', { status: 'completed-with-warnings', durationMs: 2, warningCount: 1 }),
  stage(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, 18, 'calculate-confidence'),
  event({ name: OBSERVABILITY_EVENT_NAMES.CONFIDENCE_COMPLETED, sequence: 19, payload: { overallScore: 0.82, overallLabel: 'high', scoredSuggestions: 4, factorCount: 8, overrideCount: 1, capApplied: true } }),
  stage(OBSERVABILITY_EVENT_NAMES.STAGE_COMPLETED, 20, 'calculate-confidence', { status: 'completed', durationMs: 2, warningCount: 0 }),
  event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_COMPLETED_WITH_WARNINGS, sequence: 21, payload: { status: 'completed-with-warnings', durationMs: 21_000, warningCount: 2, issueCount: 0 } }),
]);

describe('AI observability metrics engine', () => {
  it('builds execution, stage, provider, token, safety, confidence, and retry metrics from events', () => {
    const source = successfulEvents();
    const sourceJson = JSON.stringify(source);
    const metrics = createMetricsService().buildFromEvents(source, { createdAt: '2026-07-28T15:00:00.000Z' }).metrics;

    assert.equal(metrics.execution.executionId, 'exec');
    assert.equal(metrics.execution.executionStatus, 'completed-with-warnings');
    assert.equal(metrics.execution.executionMode, 'ai-enabled');
    assert.equal(metrics.execution.totalStages, 6);
    assert.equal(metrics.execution.completedStages, 4);
    assert.equal(metrics.execution.completedWithWarningsStages, 2);
    assert.equal(metrics.provider.providerId, 'test-ai');
    assert.equal(metrics.provider.modelId, 'fake-model');
    assert.equal(metrics.provider.latencyMs, 10);
    assert.equal(metrics.provider.retryCount, 1);
    assert.equal(metrics.provider.success, true);
    assert.equal(metrics.tokens.availability, 'available');
    assert.equal(metrics.tokens.totalTokens, 23);
    assert.equal(metrics.safety.preflightStatus, 'allow');
    assert.equal(metrics.safety.postflightStatus, 'allow-with-warning');
    assert.equal(metrics.safety.rejectionCount, 0);
    assert.equal(metrics.confidence.confidenceScore, 0.82);
    assert.equal(metrics.confidence.factorCount, 8);
    assert.equal(metrics.retry.retryCount, 2);
    assert.equal(JSON.stringify(source), sourceJson);
  });

  it('derives stage query metrics without cross-execution aggregation', () => {
    const metrics = createMetricsService().buildFromEvents(successfulEvents()).metrics;

    assert.equal(getStageMetricById(metrics, 'execute-provider')?.durationMs, 4_000);
    assert.equal(getSlowestStageMetric(metrics)?.stageId, 'execute-provider');
    assert.equal(getFailedStageMetrics(metrics).length, 0);
    assert.equal(getSkippedStageMetrics(metrics).length, 0);
    assert.equal(hasTokenUsage(metrics), true);
  });

  it('does not expose raw prompts, provider responses, credentials, or authorization metadata', () => {
    const metrics = createMetricsService().buildFromEvents(successfulEvents()).metrics;
    const json = JSON.stringify(metrics);

    assert.equal(json.includes('secret response'), false);
    assert.equal(json.includes('rawResponse'), false);
    assert.equal(json.includes('authorization'), false);
  });

  it('returns partial token metrics without fabricating zero values when source events are absent', () => {
    const timeline = createTimelineService().build(successfulEvents()).timeline;
    const metrics = createMetricsService().build(timeline).metrics;

    assert.equal(metrics.tokens.availability, 'unavailable');
    assert.equal(metrics.tokens.totalTokens, undefined);
    assert.equal(metrics.warnings.some((warning) => warning.code === 'METRICS_EVENT_UNAVAILABLE'), true);
    assert.equal(metrics.warnings.some((warning) => warning.code === 'METRICS_TOKEN_USAGE_UNAVAILABLE'), true);
  });

  it('represents fallback, failed stages, skipped stages, and failed retry outcome', () => {
    const metrics = createMetricsService().buildFromEvents([
      event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, sequence: 0, payload: { mode: 'ai-enabled' } }),
      stage(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, 1, 'execute-provider'),
      event({ name: OBSERVABILITY_EVENT_NAMES.PROVIDER_RETRY, sequence: 2, payload: { providerId: 'test-ai' } }),
      event({ name: OBSERVABILITY_EVENT_NAMES.PROVIDER_FAILED, sequence: 3, payload: { providerId: 'test-ai', code: 'NETWORK_ERROR', retryable: true, timeout: false } }),
      stage(OBSERVABILITY_EVENT_NAMES.STAGE_FAILED, 4, 'execute-provider', { code: 'AI_PROVIDER_EXECUTION_FAILED', durationMs: 3, retryable: true, fallbackAvailable: true }),
      event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_FALLBACK_ACTIVATED, sequence: 5, payload: { reason: 'provider failed', stage: 'execute-provider' } }),
      stage(OBSERVABILITY_EVENT_NAMES.STAGE_SKIPPED, 6, 'parse-response', { reason: 'provider failed', fallbackActivated: true }),
      event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_COMPLETED_WITH_WARNINGS, sequence: 7, payload: { status: 'deterministic-fallback', durationMs: 7, warningCount: 1, issueCount: 1 } }),
    ]).metrics;

    assert.equal(hasFallback(metrics), true);
    assert.equal(metrics.fallback.failedStage, 'execute-provider');
    assert.equal(metrics.provider.success, false);
    assert.equal(metrics.retry.retryFailure, true);
    assert.equal(getFailedStageMetrics(metrics)[0]?.stageId, 'execute-provider');
    assert.equal(getSkippedStageMetrics(metrics)[0]?.stageId, 'parse-response');
  });

  it('tracks cancellation and timeout as execution metrics', () => {
    const cancelled = createMetricsService().buildFromEvents([
      event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, sequence: 0, payload: { mode: 'ai-enabled' } }),
      event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_CANCELLED, sequence: 1, payload: { status: 'cancelled', durationMs: 1, warningCount: 0, issueCount: 1 } }),
    ]).metrics;
    const timedOut = createMetricsService().buildFromEvents([
      event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, sequence: 0, payload: { mode: 'ai-enabled' }, executionId: 'timeout' }),
      event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_TIMED_OUT, sequence: 1, payload: { status: 'timed-out', durationMs: 1, warningCount: 0, issueCount: 1 }, executionId: 'timeout' }),
    ]).metrics;

    assert.equal(cancelled.execution.cancelled, true);
    assert.equal(timedOut.execution.timedOut, true);
  });

  it('rejects event execution mismatch for an existing timeline by default', () => {
    const timeline = createTimelineService().build(successfulEvents()).timeline;
    const other = event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, sequence: 0, executionId: 'other', payload: { mode: 'ai-enabled' } });

    assert.throws(() => createMetricsService().build(timeline, { events: [...successfulEvents(), other] }), MetricsError);
  });

  it('returns immutable metrics snapshots', () => {
    const metrics = createMetricsService().buildFromEvents(successfulEvents()).metrics;

    assert.throws(() => { (metrics.stages as unknown as unknown[]).push({}); }, TypeError);
    assert.throws(() => { (metrics.execution as unknown as { totalStages: number }).totalStages = 99; }, TypeError);
  });

  it('supports strict invalid timeline rejection', () => {
    const invalidTimeline = createTimelineService().build([
      event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, sequence: 0, payload: { mode: 'ai-enabled' } }),
      event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_FAILED, sequence: 1, payload: { status: 'failed', code: 'ERR' } }),
      event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_COMPLETED, sequence: 2, payload: { status: 'completed', durationMs: 1, warningCount: 0, issueCount: 0 } }),
    ]).timeline;

    assert.throws(() => createMetricsService().build(invalidTimeline, { policy: { invalidTimelineMode: 'reject' } }), MetricsError);
  });

  it('accepts canonical MetricsBuildInput with sanitized metadata', () => {
    const timeline = createTimelineService().build(successfulEvents()).timeline;
    const metrics = createMetricsService().build({
      timeline,
      events: successfulEvents(),
      createdAt: '2026-07-28T15:00:00.000Z',
      metadata: { requestId: 'safe', apiKey: 'secret', rawPrompt: 'hidden' },
    }).metrics;

    assert.equal(metrics.metadata.requestId, 'safe');
    assert.equal('apiKey' in metrics.metadata, false);
    assert.equal('rawPrompt' in metrics.metadata, false);
    assert.equal(metrics.sourceSummary.eventSourceProvided, true);
  });

  it('omits categories by policy and preserves availability semantics', () => {
    const metrics = createMetricsService().buildFromEvents(successfulEvents(), {
      policy: { includeProviderMetrics: false, includeTokenMetrics: false },
    }).metrics;

    assert.equal(metrics.provider.availability, 'omitted');
    assert.equal(metrics.tokens.availability, 'omitted');
    assert.equal(isMetricAvailable(metrics, 'provider'), false);
    assert.deepEqual(getUnavailableCategories(metrics).filter((category) => category === 'provider' || category === 'token'), ['provider', 'token']);
    assert.equal(metrics.validation.omittedCategories.includes('provider'), true);
  });

  it('marks provider, token, confidence, retry, and fallback as not-applicable when AI stages are skipped', () => {
    const metrics = createMetricsService().buildFromEvents([
      event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, sequence: 0, payload: { mode: 'deterministic-only' } }),
      stage(OBSERVABILITY_EVENT_NAMES.STAGE_SKIPPED, 1, 'execute-provider', { reason: 'deterministic-only', fallbackActivated: false }),
      stage(OBSERVABILITY_EVENT_NAMES.STAGE_SKIPPED, 2, 'calculate-confidence', { reason: 'deterministic-only', fallbackActivated: false }),
      event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_COMPLETED, sequence: 3, payload: { status: 'completed', durationMs: 3, warningCount: 0, issueCount: 0 } }),
    ]).metrics;

    assert.equal(metrics.provider.availability, 'not-applicable');
    assert.equal(metrics.tokens.availability, 'not-applicable');
    assert.equal(metrics.confidence.availability, 'not-applicable');
    assert.equal(metrics.retry.availability, 'not-applicable');
    assert.equal(metrics.fallback.availability, 'not-applicable');
  });

  it('reports source and token inconsistencies without changing timeline-derived stage duration', () => {
    const metrics = createMetricsService().buildFromEvents(successfulEvents()).metrics;

    assert.equal(getStageMetricById(metrics, 'execute-provider')?.durationMs, 4_000);
    assert.equal(getProviderMetrics(metrics).latencyMs, 10);
    assert.equal(metrics.tokens.totalTokens, 23);
    assert.equal(metrics.tokens.calculatedTotal, 28);
    assert.equal(metrics.tokens.consistency, 'inconsistent');
    assert.equal(metrics.warnings.some((warning) => warning.code === 'METRICS_PROVIDER_LATENCY_INCONSISTENT'), true);
    assert.equal(metrics.warnings.some((warning) => warning.code === 'METRICS_TOKEN_TOTAL_INCONSISTENT'), true);
  });

  it('rejects malformed token values in strict token policy', () => {
    const bad = [
      event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, sequence: 0, payload: { mode: 'ai-enabled' } }),
      stage(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, 1, 'execute-provider'),
      event({ name: OBSERVABILITY_EVENT_NAMES.PROVIDER_COMPLETED, sequence: 2, payload: { providerId: 'test-ai', inputTokens: -1, outputTokens: 2, totalTokens: 1, retryCount: 0, success: true } }),
      stage(OBSERVABILITY_EVENT_NAMES.STAGE_COMPLETED, 3, 'execute-provider', { status: 'completed', durationMs: 2, warningCount: 0 }),
      event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_COMPLETED, sequence: 4, payload: { status: 'completed', durationMs: 4, warningCount: 0, issueCount: 0 } }),
    ];

    assert.throws(() => createMetricsService().buildFromEvents(bad, { policy: { tokenValidationMode: 'reject' } }), MetricsError);
  });

  it('keeps parallel metrics builds isolated', async () => {
    const leftEvents = successfulEvents();
    const rightEvents = successfulEvents().map((item) => ({ ...item, id: item.id.replace('exec', 'right'), executionId: 'right' } as ObservabilityEvent));
    const [left, right] = await Promise.all([
      Promise.resolve(createMetricsService().buildFromEvents(leftEvents).metrics),
      Promise.resolve(createMetricsService().buildFromEvents(rightEvents).metrics),
    ]);

    assert.equal(left.executionId, 'exec');
    assert.equal(right.executionId, 'right');
    assert.notEqual(left.executionId, right.executionId);
  });
});
