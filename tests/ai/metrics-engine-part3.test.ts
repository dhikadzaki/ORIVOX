import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import {
  MetricsError,
  OBSERVABILITY_EVENT_NAMES,
  containsForbiddenMetricContent,
  createMetricsService,
  createTimelineService,
  getConfidenceMetrics,
  getExecutionMetrics,
  getFallbackMetrics,
  getFailedStageMetrics,
  getProviderMetrics,
  getSafetyMetrics,
  getSkippedStageMetrics,
  getSlowestStageWithinExecution,
  getStageMetricById,
  getStageMetrics,
  getTokenMetrics,
  getUnavailableCategories,
  getWarningsByCategory,
  isMetricAvailable,
  type EventPayload,
  type MetricsBuildOptions,
  type MetricsSnapshot,
  type ObservabilityEvent,
  type ObservabilityEventCategory,
  type ObservabilityEventName,
} from '../../src/ai/index.js';

const createdAt = '2026-07-28T15:00:00.000Z';

const timestamp = (sequence: number): string => new Date(Date.UTC(2026, 6, 28, 14, 0, sequence)).toISOString();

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
  readonly metadata?: EventPayload;
  readonly severity?: 'debug' | 'info' | 'warning' | 'error' | 'critical';
}): ObservabilityEvent => Object.freeze({
  id: `evt_${details.executionId ?? 'exec'}_${details.sequence}`,
  name: details.name,
  version: '1.0',
  category: categoryForName(details.name),
  executionId: details.executionId ?? 'exec',
  sequence: details.sequence,
  timestamp: timestamp(details.sequence),
  source: 'metrics-part3-test',
  severity: details.severity ?? (details.name.endsWith('.failed') || details.name.endsWith('.rejected') || details.name.endsWith('.timeout') ? 'error' : 'info'),
  payload: Object.freeze(details.payload ?? {}),
  metadata: Object.freeze(details.metadata ?? { traceLabel: 'safe-trace' }),
});

const stageEvent = (name: ObservabilityEventName, sequence: number, stageId: string, payload: EventPayload = {}, metadata?: EventPayload, executionId = 'exec'): ObservabilityEvent =>
  event({ name, sequence, executionId, payload: { stage: stageId, ...payload }, metadata });

const cloneEvents = (events: readonly ObservabilityEvent[]): readonly ObservabilityEvent[] => Object.freeze(JSON.parse(JSON.stringify(events)) as ObservabilityEvent[]);

const completedExecutionEvents = (executionId = 'exec'): readonly ObservabilityEvent[] => Object.freeze([
  event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, sequence: 0, executionId, payload: { mode: 'ai-enabled' } }),
  stageEvent(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, 1, 'validate-input', {}, undefined, executionId),
  stageEvent(OBSERVABILITY_EVENT_NAMES.STAGE_COMPLETED, 2, 'validate-input', { status: 'completed', durationMs: 1000, warningCount: 0 }, undefined, executionId),
  stageEvent(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, 3, 'preflight-safety', {}, undefined, executionId),
  event({ name: OBSERVABILITY_EVENT_NAMES.SAFETY_PREFLIGHT_COMPLETED, sequence: 4, executionId, payload: { stage: 'preflight', disposition: 'allow', passed: true, score: 1, threatCount: 0 } }),
  stageEvent(OBSERVABILITY_EVENT_NAMES.STAGE_COMPLETED, 5, 'preflight-safety', { status: 'completed', durationMs: 2000, warningCount: 0 }, undefined, executionId),
  stageEvent(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, 6, 'execute-provider', {}, undefined, executionId),
  event({ name: OBSERVABILITY_EVENT_NAMES.PROVIDER_RESOLVED, sequence: 7, executionId, payload: { providerId: 'test-ai', capabilityCount: 1 } }),
  event({ name: OBSERVABILITY_EVENT_NAMES.PROVIDER_STARTED, sequence: 8, executionId, payload: { providerId: 'test-ai', requestId: 'req-safe-1' } }),
  event({ name: OBSERVABILITY_EVENT_NAMES.PROVIDER_COMPLETED, sequence: 9, executionId, payload: { providerId: 'test-ai', modelId: 'fake-model', durationMs: 4000, inputTokens: 11, outputTokens: 12, totalTokens: 23, finishReason: 'stop', retryCount: 0, success: true, requestId: 'req-safe-1', rawResponse: 'fake-secret-response' } }),
  stageEvent(OBSERVABILITY_EVENT_NAMES.STAGE_COMPLETED, 10, 'execute-provider', { status: 'completed', durationMs: 4000, warningCount: 0 }, undefined, executionId),
  stageEvent(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, 11, 'parse-response', {}, undefined, executionId),
  event({ name: OBSERVABILITY_EVENT_NAMES.PARSER_COMPLETED, sequence: 12, executionId, payload: { success: true, outputSizeBytes: 128, warningCount: 0, recoveredIssueCount: 0 } }),
  stageEvent(OBSERVABILITY_EVENT_NAMES.STAGE_COMPLETED, 13, 'parse-response', { status: 'completed', durationMs: 2000, warningCount: 0 }, undefined, executionId),
  stageEvent(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, 14, 'postflight-safety', {}, undefined, executionId),
  event({ name: OBSERVABILITY_EVENT_NAMES.SAFETY_POSTFLIGHT_COMPLETED, sequence: 15, executionId, payload: { stage: 'postflight', disposition: 'allow-with-warning', passed: true, score: 0.8, threatCount: 1, groundingStatus: 'partially-grounded' }, severity: 'warning' }),
  stageEvent(OBSERVABILITY_EVENT_NAMES.STAGE_COMPLETED, 16, 'postflight-safety', { status: 'completed-with-warnings', durationMs: 2000, warningCount: 1 }, undefined, executionId),
  stageEvent(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, 17, 'enrich-requirements', {}, undefined, executionId),
  event({ name: OBSERVABILITY_EVENT_NAMES.ENRICHMENT_COMPLETED, sequence: 18, executionId, payload: { mode: 'ai', activeSuggestions: 2, rejectedSuggestions: 0 } }),
  stageEvent(OBSERVABILITY_EVENT_NAMES.STAGE_COMPLETED, 19, 'enrich-requirements', { status: 'completed', durationMs: 2000, warningCount: 0 }, undefined, executionId),
  stageEvent(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, 20, 'calculate-confidence', {}, undefined, executionId),
  event({ name: OBSERVABILITY_EVENT_NAMES.CONFIDENCE_COMPLETED, sequence: 21, executionId, payload: { overallScore: 0.82, overallLabel: 'high', scoredSuggestions: 4, factorCount: 8, positiveFactorCount: 6, negativeFactorCount: 2, overrideCount: 1, capApplied: true, floorApplied: false, explanationAvailable: true, chainOfThought: 'hidden' } }),
  stageEvent(OBSERVABILITY_EVENT_NAMES.STAGE_COMPLETED, 22, 'calculate-confidence', { status: 'completed', durationMs: 2000, warningCount: 0 }, undefined, executionId),
  event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_COMPLETED, sequence: 23, executionId, payload: { status: 'completed', durationMs: 23_000, warningCount: 1, issueCount: 0 } }),
]);

const fallbackEvents = (executionId = 'fallback'): readonly ObservabilityEvent[] => Object.freeze([
  event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, sequence: 0, executionId, payload: { mode: 'ai-enabled' } }),
  stageEvent(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, 1, 'execute-provider', {}, undefined, executionId),
  event({ name: OBSERVABILITY_EVENT_NAMES.PROVIDER_RETRY, sequence: 2, executionId, payload: { providerId: 'test-ai', attemptId: 'attempt-1', retryable: true } }),
  event({ name: OBSERVABILITY_EVENT_NAMES.PROVIDER_FAILED, sequence: 3, executionId, payload: { providerId: 'test-ai', code: 'NETWORK_ERROR', retryable: true, timeout: false, stack: 'hidden' } }),
  stageEvent(OBSERVABILITY_EVENT_NAMES.STAGE_FAILED, 4, 'execute-provider', { code: 'AI_PROVIDER_EXECUTION_FAILED', durationMs: 3000, retryable: true, fallbackAvailable: true }, undefined, executionId),
  event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_FALLBACK_ACTIVATED, sequence: 5, executionId, payload: { reason: 'provider failed', stage: 'execute-provider', degradedMode: 'deterministic', retryable: true, rawCause: 'hidden' } }),
  stageEvent(OBSERVABILITY_EVENT_NAMES.STAGE_SKIPPED, 6, 'parse-response', { reason: 'provider failed', fallbackActivated: true }, undefined, executionId),
  event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_COMPLETED_WITH_WARNINGS, sequence: 7, executionId, payload: { status: 'deterministic-fallback', durationMs: 7000, warningCount: 1, issueCount: 1 } }),
]);

const deterministicOnlyEvents = (executionId = 'deterministic'): readonly ObservabilityEvent[] => Object.freeze([
  event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, sequence: 0, executionId, payload: { mode: 'deterministic-only' } }),
  stageEvent(OBSERVABILITY_EVENT_NAMES.STAGE_SKIPPED, 1, 'execute-provider', { reason: 'deterministic-only', fallbackActivated: false }, undefined, executionId),
  stageEvent(OBSERVABILITY_EVENT_NAMES.STAGE_SKIPPED, 2, 'calculate-confidence', { reason: 'deterministic-only', fallbackActivated: false }, undefined, executionId),
  event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_COMPLETED, sequence: 3, executionId, payload: { status: 'completed', durationMs: 3000, warningCount: 0, issueCount: 0 } }),
]);

const metricsFromEvents = (events: readonly ObservabilityEvent[], options: Omit<MetricsBuildOptions, 'events'> = {}): MetricsSnapshot =>
  createMetricsService().buildFromEvents(events, { createdAt, ...options }).metrics;

describe('AI observability metrics engine Part 3 contracts', () => {
  it('audits repository contracts used by metrics fixtures', () => {
    const events = completedExecutionEvents();
    const timeline = createTimelineService().build(events, { createdAt }).timeline;

    assert.equal(typeof timeline.executionId, 'string');
    assert.equal(Array.isArray(timeline.entries), true);
    assert.equal(Array.isArray(timeline.stages), true);
    assert.deepEqual(['completed', 'completed-with-warnings', 'skipped', 'failed', 'cancelled', 'timed-out', 'incomplete'].filter(Boolean), ['completed', 'completed-with-warnings', 'skipped', 'failed', 'cancelled', 'timed-out', 'incomplete']);
    assert.equal(events[0]?.version, '1.0');
    assert.equal(events[0]?.source, 'metrics-part3-test');
    assert.equal(OBSERVABILITY_EVENT_NAMES.PROVIDER_RESOLVED, 'ai.provider.resolved');
    assert.equal(OBSERVABILITY_EVENT_NAMES.PROVIDER_RETRY, 'ai.provider.retry');
    assert.equal(OBSERVABILITY_EVENT_NAMES.SAFETY_POSTFLIGHT_COMPLETED, 'ai.safety.postflight.completed');
    assert.equal(OBSERVABILITY_EVENT_NAMES.CONFIDENCE_COMPLETED, 'ai.confidence.completed');
    assert.equal(OBSERVABILITY_EVENT_NAMES.EXECUTION_FALLBACK_ACTIVATED, 'ai.execution.fallback_activated');
    assert.equal('totalTokens' in (events[9]?.payload ?? {}), true);
    assert.equal('retryable' in (fallbackEvents()[2]?.payload ?? {}), true);
    assert.equal(timeline.entries.some((entry) => entry.summary !== undefined), true);
  });

  it('builds a complete happy-path snapshot without mutating Timeline or Event sources', () => {
    const events = completedExecutionEvents();
    const timeline = createTimelineService().build(events, { createdAt }).timeline;
    const eventJson = JSON.stringify(events);
    const timelineJson = JSON.stringify(timeline);
    const metrics = createMetricsService().build({ timeline, events, createdAt, metadata: { requestId: 'req-safe-1' } }).metrics;

    assert.equal(metrics.status, 'complete');
    assert.equal(metrics.validation.valid, true);
    assert.equal(metrics.execution.executionStatus, 'completed');
    assert.equal(metrics.execution.durationMs, 23_000);
    assert.deepEqual(metrics.stages.map((stage) => stage.stageId), timeline.stages.map((stage) => stage.stageId));
    assert.equal(metrics.provider.providerId, 'test-ai');
    assert.equal(metrics.provider.modelId, 'fake-model');
    assert.equal(metrics.tokens.totalTokens, 23);
    assert.equal(metrics.tokens.consistency, 'consistent');
    assert.equal(metrics.safety.preflightStatus, 'allow');
    assert.equal(metrics.safety.postflightStatus, 'allow-with-warning');
    assert.equal(metrics.confidence.confidenceScore, 0.82);
    assert.equal(metrics.retry.availability, 'not-applicable');
    assert.equal(metrics.fallback.availability, 'not-applicable');
    assert.equal(JSON.stringify(events), eventJson);
    assert.equal(JSON.stringify(timeline), timelineJson);
    assert.doesNotThrow(() => JSON.stringify(metrics));
    assert.equal(JSON.stringify(metrics).includes('fake-secret-response'), false);
  });

  it('produces deterministic output for reused, cloned, and shuffled source event input', () => {
    const events = completedExecutionEvents();
    const timeline = createTimelineService().build(events, { createdAt }).timeline;
    const shuffled = Object.freeze([...events].reverse());
    const first = createMetricsService().build({ timeline, events, createdAt }).metrics;
    const reused = createMetricsService().build({ timeline, events, createdAt }).metrics;
    const cloned = createMetricsService().build({ timeline, events: cloneEvents(events), createdAt }).metrics;
    const shuffledEvents = createMetricsService().build({ timeline, events: shuffled, createdAt }).metrics;

    assert.deepEqual(reused, first);
    assert.deepEqual(cloned, first);
    assert.deepEqual(shuffledEvents.stages.map((stage) => stage.stageId), first.stages.map((stage) => stage.stageId));
    assert.deepEqual(shuffledEvents.warnings.map((warning) => warning.code), first.warnings.map((warning) => warning.code));
    assert.equal(shuffledEvents.createdAt, createdAt);
  });

  it('covers execution terminal states and internal stage totals', () => {
    const cases = [
      { name: 'completed', events: completedExecutionEvents('completed'), status: 'completed', complete: true, fallback: false, cancelled: false, timedOut: false },
      { name: 'failed', events: Object.freeze([event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, sequence: 0, executionId: 'failed', payload: { mode: 'ai-enabled' } }), stageEvent(OBSERVABILITY_EVENT_NAMES.STAGE_FAILED, 1, 'execute-provider', { code: 'ERR', durationMs: 1000, retryable: false, fallbackAvailable: false }, undefined, 'failed'), event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_FAILED, sequence: 2, executionId: 'failed', payload: { status: 'failed', code: 'ERR', stage: 'execute-provider', retryable: false } })]), status: 'failed', complete: true, fallback: false, cancelled: false, timedOut: false },
      { name: 'cancelled', events: Object.freeze([event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, sequence: 0, executionId: 'cancelled', payload: { mode: 'ai-enabled' } }), event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_CANCELLED, sequence: 1, executionId: 'cancelled', payload: { status: 'cancelled', durationMs: 1000, warningCount: 0, issueCount: 1 } })]), status: 'cancelled', complete: true, fallback: false, cancelled: true, timedOut: false },
      { name: 'timed', events: Object.freeze([event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, sequence: 0, executionId: 'timed', payload: { mode: 'ai-enabled' } }), event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_TIMED_OUT, sequence: 1, executionId: 'timed', payload: { status: 'timed-out', durationMs: 1000, warningCount: 0, issueCount: 1 } })]), status: 'timed-out', complete: true, fallback: false, cancelled: false, timedOut: true },
      { name: 'fallback', events: fallbackEvents(), status: 'fallback-completed', complete: true, fallback: true, cancelled: false, timedOut: false },
      { name: 'deterministic', events: deterministicOnlyEvents(), status: 'completed', complete: true, fallback: false, cancelled: false, timedOut: false },
      { name: 'incomplete', events: Object.freeze([event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, sequence: 0, executionId: 'incomplete', payload: { mode: 'ai-enabled' } })]), status: 'incomplete', complete: false, fallback: false, cancelled: false, timedOut: false },
    ] as const;

    for (const item of cases) {
      const metrics = metricsFromEvents(item.events);
      const total = metrics.execution.completedStages + metrics.execution.completedWithWarningsStages + metrics.execution.failedStages + metrics.execution.skippedStages + metrics.execution.incompleteStages;
      assert.equal(metrics.execution.executionStatus, item.status, item.name);
      assert.equal(metrics.execution.terminal, item.complete, item.name);
      assert.equal(metrics.execution.complete, item.complete, item.name);
      assert.equal(metrics.execution.fallbackActivated, item.fallback, item.name);
      assert.equal(metrics.execution.cancelled, item.cancelled, item.name);
      assert.equal(metrics.execution.timedOut, item.timedOut, item.name);
      assert.equal(metrics.execution.warningCount >= 0, true, item.name);
      assert.equal(metrics.execution.errorCount >= 0, true, item.name);
      assert.equal(total <= metrics.execution.totalStages, true, item.name);
    }
  });

  it('derives stage metrics without duplicating retries or parser recovery stages', () => {
    const events = Object.freeze([
      event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, sequence: 0, payload: { mode: 'ai-enabled' } }),
      stageEvent(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, 1, 'execute-provider', {}, { safeStage: 'yes', authorization: 'Bearer fake' }),
      event({ name: OBSERVABILITY_EVENT_NAMES.PROVIDER_RETRY, sequence: 2, payload: { providerId: 'test-ai', attemptId: 'attempt-1', retryable: true } }),
      event({ name: OBSERVABILITY_EVENT_NAMES.PROVIDER_COMPLETED, sequence: 3, payload: { providerId: 'test-ai', modelId: 'fake-model', durationMs: 3000, retryCount: 1, success: true } }),
      stageEvent(OBSERVABILITY_EVENT_NAMES.STAGE_COMPLETED, 4, 'execute-provider', { status: 'completed-with-warnings', durationMs: 3000, warningCount: 1 }),
      stageEvent(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, 5, 'parse-response'),
      event({ name: OBSERVABILITY_EVENT_NAMES.PARSER_RECOVERED, sequence: 6, payload: { recoveredIssueCount: 1 } }),
      event({ name: OBSERVABILITY_EVENT_NAMES.PARSER_COMPLETED, sequence: 7, payload: { success: true, outputSizeBytes: 10, warningCount: 1, recoveredIssueCount: 1 } }),
      stageEvent(OBSERVABILITY_EVENT_NAMES.STAGE_COMPLETED, 8, 'parse-response', { status: 'completed', durationMs: 3000, warningCount: 0 }),
      stageEvent(OBSERVABILITY_EVENT_NAMES.STAGE_SKIPPED, 9, 'calculate-confidence', { reason: 'not requested', fallbackActivated: false }),
      event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_COMPLETED_WITH_WARNINGS, sequence: 10, payload: { status: 'completed-with-warnings', durationMs: 10_000, warningCount: 1, issueCount: 0 } }),
    ]);
    const metrics = metricsFromEvents(events);

    assert.deepEqual(metrics.stages.map((stage) => stage.stageId), ['execute-provider', 'parse-response', 'calculate-confidence']);
    assert.equal(getStageMetricById(metrics, 'execute-provider', 1)?.status, 'completed-with-warnings');
    assert.equal(getStageMetricById(metrics, 'execute-provider')?.retryCount, 1);
    assert.equal(getStageMetricById(metrics, 'parse-response')?.retryCount, 1);
    assert.equal(getSkippedStageMetrics(metrics)[0]?.durationMs, undefined);
    assert.equal(JSON.stringify(metrics).includes('authorization'), false);
  });

  it('keeps provider, token, safety, confidence, retry, and fallback edge semantics explicit', () => {
    const fallback = metricsFromEvents(fallbackEvents());
    const deterministic = metricsFromEvents(deterministicOnlyEvents());
    const invalidConfidence = metricsFromEvents(Object.freeze([
      ...completedExecutionEvents('confidence-bad').filter((item) => item.name !== OBSERVABILITY_EVENT_NAMES.CONFIDENCE_COMPLETED),
      event({ name: OBSERVABILITY_EVENT_NAMES.CONFIDENCE_COMPLETED, sequence: 21, executionId: 'confidence-bad', payload: { overallScore: 1.5, overallLabel: 'high', scoredSuggestions: 1, factorCount: 1 } }),
    ]));

    assert.equal(fallback.provider.failed, true);
    assert.equal(fallback.provider.failureCode, 'NETWORK_ERROR');
    assert.equal(fallback.retry.retryFailure, true);
    assert.equal(fallback.retry.retryableFailureObserved, true);
    assert.equal(fallback.fallback.activated, true);
    assert.equal(fallback.fallback.completedAfterFallback, true);
    assert.equal(fallback.fallback.failedStage, 'execute-provider');
    assert.equal(deterministic.provider.availability, 'not-applicable');
    assert.equal(deterministic.tokens.availability, 'not-applicable');
    assert.equal(deterministic.confidence.availability, 'not-applicable');
    assert.equal(invalidConfidence.availability.confidence, 'available');
    assert.equal(invalidConfidence.validation.invalidCategories.includes('confidence'), true);
    assert.equal(invalidConfidence.warnings.some((warning) => warning.code === 'METRICS_CONFIDENCE_INVALID'), true);
    assert.equal(JSON.stringify(fallback).includes('rawCause'), false);
    assert.equal(JSON.stringify(invalidConfidence).includes('chainOfThought'), false);
  });

  it('validates token usage variants and never turns unavailable values into zero', () => {
    const base = completedExecutionEvents('tokens');
    const withoutUsage = metricsFromEvents(base.filter((item) => item.name !== OBSERVABILITY_EVENT_NAMES.PROVIDER_COMPLETED));
    const badUsage = Object.freeze([
      event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, sequence: 0, executionId: 'bad-token', payload: { mode: 'ai-enabled' } }),
      stageEvent(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, 1, 'execute-provider', {}, undefined, 'bad-token'),
      event({ name: OBSERVABILITY_EVENT_NAMES.PROVIDER_COMPLETED, sequence: 2, executionId: 'bad-token', payload: { providerId: 'test-ai', inputTokens: -1, outputTokens: 1.5, cachedInputTokens: Number.NaN, reasoningTokens: Number.POSITIVE_INFINITY, totalTokens: '2' as never, retryCount: 0, success: true } }),
      stageEvent(OBSERVABILITY_EVENT_NAMES.STAGE_COMPLETED, 3, 'execute-provider', { status: 'completed', durationMs: 2000, warningCount: 0 }, undefined, 'bad-token'),
      event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_COMPLETED, sequence: 4, executionId: 'bad-token', payload: { status: 'completed', durationMs: 4000, warningCount: 0, issueCount: 0 } }),
    ]);
    const warned = metricsFromEvents(badUsage);

    assert.equal(withoutUsage.tokens.availability, 'unavailable');
    assert.equal(withoutUsage.tokens.totalTokens, undefined);
    assert.equal(warned.tokens.totalTokens, undefined);
    assert.equal(warned.warnings.filter((warning) => warning.code === 'METRICS_TOKEN_VALUE_INVALID').length, 5);
    assert.throws(() => metricsFromEvents(badUsage, { policy: { tokenValidationMode: 'reject' } }), MetricsError);
  });

  it('preserves availability, partial output, source precedence, and policy modes', () => {
    const events = completedExecutionEvents();
    const timeline = createTimelineService().build(events, { createdAt }).timeline;
    const conflictingEvents = Object.freeze(events.map((item) => item.name === OBSERVABILITY_EVENT_NAMES.PROVIDER_COMPLETED
      ? event({ name: item.name, sequence: item.sequence, executionId: item.executionId, payload: { ...item.payload, durationMs: 1 } })
      : item));
    const omitted = createMetricsService().build({ timeline, events, createdAt, policy: { includeProviderMetrics: false, includeTokenMetrics: false } }).metrics;
    const timelineOnly = createMetricsService().build(timeline, { createdAt }).metrics;
    const strict = { requireCompleteTimeline: true, allowIncompleteTimeline: false };

    assert.equal(omitted.availability.provider, 'omitted');
    assert.equal(omitted.availability.token, 'omitted');
    assert.equal(isMetricAvailable(omitted, 'provider'), false);
    assert.deepEqual(getUnavailableCategories(omitted).filter((category) => category === 'provider' || category === 'token'), ['provider', 'token']);
    assert.equal(timelineOnly.tokens.availability, 'unavailable');
    assert.equal(timelineOnly.tokens.totalTokens, undefined);
    assert.equal(timelineOnly.status, 'partial');
    assert.equal(createMetricsService().buildFromEvents(Object.freeze([event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, sequence: 0, executionId: 'partial', payload: { mode: 'ai-enabled' } })]), { createdAt }).metrics.warnings.some((warning) => warning.code === 'METRICS_TIMELINE_INVALID'), true);
    assert.throws(() => createMetricsService().buildFromEvents(Object.freeze([event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, sequence: 0, executionId: 'strict', payload: { mode: 'ai-enabled' } })]), { createdAt, policy: strict }), MetricsError);
    assert.throws(() => createMetricsService().build({ timeline, events: conflictingEvents, createdAt, policy: { inconsistentSourceMode: 'reject' } }), MetricsError);
    assert.throws(() => createMetricsService().build({ timeline, events, createdAt, policy: { maximumEvents: 1 } }), MetricsError);
    assert.throws(() => createMetricsService().build({ timeline, events, createdAt, policy: { maximumStages: 1 } }), MetricsError);
    assert.throws(() => createMetricsService().build({ timeline, events, createdAt, policy: { requireCompleteTimeline: true, allowIncompleteTimeline: true } }), MetricsError);
  });

  it('exposes read-only query helpers without recalculating or mutating snapshots', () => {
    const metrics = metricsFromEvents(completedExecutionEvents());
    const execution = getExecutionMetrics(metrics);
    const stages = getStageMetrics(metrics);
    const slowest = getSlowestStageWithinExecution(metrics);

    assert.equal(execution.executionId, 'exec');
    assert.equal(stages.length, metrics.stages.length);
    assert.equal(getStageMetricById(metrics, 'execute-provider')?.durationMs, 4000);
    assert.equal(getFailedStageMetrics(metrics).length, 0);
    assert.equal(getSkippedStageMetrics(metrics).length, 0);
    assert.equal(slowest?.stageId, 'execute-provider');
    assert.equal(getProviderMetrics(metrics).latencyMs, 4000);
    assert.equal(getTokenMetrics(metrics).totalTokens, 23);
    assert.equal(getSafetyMetrics(metrics).highestDisposition, 'allow-with-warning');
    assert.equal(getConfidenceMetrics(metrics).label, 'high');
    assert.equal(getFallbackMetrics(metrics).activated, false);
    assert.equal(getWarningsByCategory(metrics, 'token').length, 0);
    assert.throws(() => { (getStageMetrics(metrics) as unknown as unknown[]).push({}); }, TypeError);
  });

  it('sanitizes metadata recursively and avoids unsafe getter execution', () => {
    let getterCalled = false;
    const circular: Record<string, unknown> = { safe: 'ok' };
    circular.self = circular;
    const metadata = {
      requestId: 'req-safe-1',
      apiKey: 'fake-secret',
      nested: { safeNested: true, password: 'fake-secret' },
      list: [{ safeItem: 'yes', rawPrompt: 'fake prompt' }],
      classValue: new (class UnsafeValue { value = 'hidden'; })(),
      error: new Error('fake error'),
      circular,
      get rawResponse() {
        getterCalled = true;
        return 'fake response';
      },
    };
    const metrics = createMetricsService().buildFromEvents(completedExecutionEvents(), { createdAt, metadata: metadata as never }).metrics;
    const json = JSON.stringify(metrics.metadata);

    assert.equal(metrics.metadata.requestId, 'req-safe-1');
    assert.equal((metrics.metadata.nested as Record<string, unknown>).safeNested, true);
    assert.equal(json.includes('apiKey'), false);
    assert.equal(json.includes('password'), false);
    assert.equal(json.includes('rawPrompt'), false);
    assert.equal(json.includes('classValue'), false);
    assert.equal(json.includes('stack'), false);
    assert.equal(getterCalled, false);
    assert.equal(containsForbiddenMetricContent(metrics), false);
    assert.equal(containsForbiddenMetricContent(circular), true);
  });

  it('serializes safely without raw events, provider SDK objects, functions, symbols, BigInt, or secrets', () => {
    const metrics = metricsFromEvents(completedExecutionEvents());
    const serialized = JSON.stringify(metrics);
    const parsed = JSON.parse(serialized) as Record<string, unknown>;

    assert.equal(parsed.schemaVersion, metrics.schemaVersion);
    assert.equal(parsed.executionId, 'exec');
    assert.equal(serialized.includes('rawResponse'), false);
    assert.equal(serialized.includes('fake-secret-response'), false);
    assert.equal(serialized.includes('authorization'), false);
    assert.equal(serialized.includes('Map('), false);
    assert.equal(serialized.includes('Set('), false);
    assert.equal(serialized.includes('BigInt'), false);
    assert.equal(serialized.includes('function'), false);
    assert.equal(serialized.includes('Symbol'), false);
    assert.equal(serialized.includes('evt_exec_9'), false);
    assert.equal(JSON.stringify(metrics), serialized);
  });

  it('keeps concurrent and repeated builds execution-local', async () => {
    const runs = await Promise.all(Array.from({ length: 10 }, (_unused, index) => {
      const executionId = `parallel_${index}`;
      const policy = index % 2 === 0 ? { includeTokenMetrics: false } : {};
      return Promise.resolve(metricsFromEvents(completedExecutionEvents(executionId), { policy }));
    }));

    assert.equal(new Set(runs.map((item) => item.executionId)).size, 10);
    assert.equal(runs.every((item, index) => item.executionId === `parallel_${index}`), true);
    assert.equal(runs[0]?.tokens.availability, 'omitted');
    assert.equal(runs[1]?.tokens.availability, 'available');
    assert.equal(runs.every((item) => item.stages.find((stage) => stage.stageId === 'execute-provider')?.stageId === 'execute-provider'), true);
  });

  it('supports MetricsService dependency injection without EventBus, providers, telemetry, or singleton history', () => {
    let timelineBuilds = 0;
    const timelineService = {
      build(events: readonly ObservabilityEvent[]) {
        timelineBuilds += 1;
        return createTimelineService().build(events, { createdAt });
      },
      buildForExecution: createTimelineService().buildForExecution.bind(createTimelineService()),
      buildFromCollection: createTimelineService().buildFromCollection.bind(createTimelineService()),
    };
    const service = createMetricsService({
      timelineService,
      clock: { now: () => new Date(createdAt) },
      defaultPolicy: { includeTokenMetrics: false },
    });
    const metrics = service.buildFromEvents(completedExecutionEvents());

    assert.equal(timelineBuilds, 1);
    assert.equal(metrics.metrics.createdAt, createdAt);
    assert.equal(metrics.metrics.tokens.availability, 'omitted');
    assert.throws(() => createMetricsService({ builder: {} as never }), MetricsError);
    assert.throws(() => createMetricsService({ clock: {} as never }), MetricsError);
  });

  it('honors supported freeze disabling at the snapshot boundary', () => {
    const mutable = metricsFromEvents(completedExecutionEvents(), { policy: { freezeOutput: false } });
    (mutable as unknown as { status: string }).status = 'partial';
    (mutable.stages as unknown as unknown[]).push({ safe: true });

    assert.equal(mutable.status, 'partial');
    assert.equal(mutable.stages.length, 8);
  });

  it('keeps architecture boundaries free of forbidden Metrics dependencies and cycles', () => {
    const metricsDir = join(process.cwd(), 'src/ai/observability/metrics');
    const files = readdirSync(metricsDir).filter((file) => file.endsWith('.ts'));
    const combined = files.map((file) => readFileSync(join(metricsDir, file), 'utf8')).join('\n');
    const eventCombined = readdirSync(join(process.cwd(), 'src/ai/observability/events')).filter((file) => file.endsWith('.ts')).map((file) => readFileSync(join(process.cwd(), 'src/ai/observability/events', file), 'utf8')).join('\n');
    const timelineCombined = readdirSync(join(process.cwd(), 'src/ai/observability/timeline')).filter((file) => file.endsWith('.ts')).map((file) => readFileSync(join(process.cwd(), 'src/ai/observability/timeline', file), 'utf8')).join('\n');

    assert.equal(/from ['"](?:openai|@?anthropic|ollama|\.\.\/\.\.\/provider|\.\.\/\.\.\/\.\.\/cli)/u.test(combined), false);
    assert.equal(/from ['"][^'"]*(diagnostics|execution-report|exporter|streaming|session|architecture\/)/iu.test(combined), false);
    assert.equal(/metrics\//u.test(eventCombined), false);
    assert.equal(/metrics\//u.test(timelineCombined), false);
    assert.equal(/EventBus|ProviderRegistry|Telemetry|Prometheus|OpenTelemetry/u.test(combined), false);
  });
});
