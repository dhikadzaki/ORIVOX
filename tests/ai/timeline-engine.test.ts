import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  EventCollector,
  OBSERVABILITY_EVENT_NAMES,
  TimelineError,
  createInMemoryEventBus,
  createTimelineService,
  getEntriesBetweenSequences,
  getEntriesByCategory,
  getEntriesByEventName,
  getFallbackEntry,
  getFailedStages,
  getLongestStage,
  getSkippedStages,
  getStageById,
  getTerminalEntry,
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
  severity: details.name.endsWith('.failed') || details.name.endsWith('.timed_out') ? 'error' : 'info',
  payload: Object.freeze(details.payload ?? {}),
  metadata: Object.freeze({ traceLabel: 'safe', apiKey: '[REDACTED]' }),
});

const stage = (name: ObservabilityEventName, sequence: number, stageId: string, payload: EventPayload = {}): ObservabilityEvent =>
  event({ name, sequence, payload: { stage: stageId, ...payload } });

const validEvents = (): readonly ObservabilityEvent[] => Object.freeze([
  event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_COMPLETED, sequence: 10, payload: { status: 'completed', durationMs: 10, warningCount: 0, issueCount: 0 } }),
  stage(OBSERVABILITY_EVENT_NAMES.STAGE_COMPLETED, 2, 'validate-input', { status: 'completed', durationMs: 1, warningCount: 0 }),
  event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, sequence: 0, payload: { mode: 'ai-enabled' } }),
  stage(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, 1, 'validate-input'),
  stage(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, 3, 'build-context'),
  stage(OBSERVABILITY_EVENT_NAMES.STAGE_COMPLETED, 4, 'build-context', { status: 'completed', durationMs: 1, warningCount: 0 }),
  stage(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, 5, 'execute-provider'),
  event({ name: OBSERVABILITY_EVENT_NAMES.PROVIDER_STARTED, sequence: 6, payload: { providerId: 'test-ai', prompt: 'raw prompt must not copy' } }),
  event({ name: OBSERVABILITY_EVENT_NAMES.PROVIDER_COMPLETED, sequence: 7, payload: { providerId: 'test-ai', totalTokens: 10, response: 'raw provider response must not copy', retryCount: 0, success: true } }),
  stage(OBSERVABILITY_EVENT_NAMES.STAGE_COMPLETED, 8, 'execute-provider', { status: 'completed', durationMs: 3, warningCount: 0 }),
  stage(OBSERVABILITY_EVENT_NAMES.STAGE_SKIPPED, 9, 'parse-response', { reason: 'test skip', fallbackActivated: false }),
]);

describe('AI observability timeline engine', () => {
  it('builds an immutable timeline from valid events using sequence order', () => {
    const source = validEvents();
    const sourceJson = JSON.stringify(source);
    const result = createTimelineService().build(source, { createdAt: '2026-07-28T15:00:00.000Z' });

    assert.equal(result.timeline.executionId, 'exec');
    assert.equal(result.timeline.status, 'completed');
    assert.equal(result.timeline.executionSpan.startEventId, 'evt_exec_0');
    assert.equal(result.timeline.executionSpan.endEventId, 'evt_exec_10');
    assert.equal(result.timeline.executionSpan.durationMs, 10_000);
    assert.deepEqual(result.timeline.entries.map((entry) => entry.sequence), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    assert.equal(getStageById(result.timeline, 'validate-input')?.status, 'completed');
    assert.equal(getStageById(result.timeline, 'parse-response')?.status, 'skipped');
    assert.equal(JSON.stringify(source), sourceJson);
    assert.throws(() => { (result.timeline.entries as unknown as unknown[]).push(source[0]); }, TypeError);
  });

  it('keeps raw prompt and provider response out of timeline entries', () => {
    const timeline = createTimelineService().build(validEvents()).timeline;
    const json = JSON.stringify(timeline);

    assert.equal(json.includes('raw prompt must not copy'), false);
    assert.equal(json.includes('raw provider response must not copy'), false);
    assert.equal(json.includes('apiKey'), false);
  });

  it('represents fallback without making fallback terminal', () => {
    const timeline = createTimelineService().build([
      event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, sequence: 0, payload: { mode: 'ai-enabled' } }),
      stage(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, 1, 'execute-provider'),
      event({ name: OBSERVABILITY_EVENT_NAMES.PROVIDER_FAILED, sequence: 2, payload: { providerId: 'test-ai', code: 'NETWORK_ERROR', retryable: true, timeout: false } }),
      stage(OBSERVABILITY_EVENT_NAMES.STAGE_FAILED, 3, 'execute-provider', { code: 'AI_PROVIDER_EXECUTION_FAILED', durationMs: 2, retryable: true, fallbackAvailable: true }),
      event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_FALLBACK_ACTIVATED, sequence: 4, payload: { reason: 'provider failed', stage: 'execute-provider' } }),
      stage(OBSERVABILITY_EVENT_NAMES.STAGE_SKIPPED, 5, 'parse-response', { reason: 'provider failed', fallbackActivated: true }),
      event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_COMPLETED_WITH_WARNINGS, sequence: 6, payload: { status: 'deterministic-fallback', durationMs: 6, warningCount: 1, issueCount: 1 } }),
    ]).timeline;

    assert.equal(timeline.status, 'fallback-completed');
    assert.equal(timeline.executionSpan.fallbackActivated, true);
    assert.equal(timeline.fallback?.failedStage, 'execute-provider');
    assert.equal(getFallbackEntry(timeline)?.sequence, 4);
    assert.equal(getTerminalEntry(timeline)?.sequence, 6);
    assert.equal(getFailedStages(timeline)[0]?.stageId, 'execute-provider');
    assert.equal(getSkippedStages(timeline)[0]?.stageId, 'parse-response');
  });

  it('reports missing start, missing terminal, duplicate terminal, and event after terminal', () => {
    const service = createTimelineService();
    const missingStart = service.build([
      event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_COMPLETED, sequence: 1, payload: { status: 'completed', durationMs: 1, warningCount: 0, issueCount: 0 } }),
    ]).timeline;
    const missingEnd = service.build([
      event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, sequence: 0, payload: { mode: 'ai-enabled' } }),
    ]).timeline;
    const duplicateTerminal = service.build([
      event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, sequence: 0, payload: { mode: 'ai-enabled' } }),
      event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_FAILED, sequence: 1, payload: { status: 'failed', code: 'ERR' } }),
      event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_COMPLETED, sequence: 2, payload: { status: 'completed', durationMs: 1, warningCount: 0, issueCount: 0 } }),
      stage(OBSERVABILITY_EVENT_NAMES.STAGE_SKIPPED, 3, 'finalize-result', { reason: 'late', fallbackActivated: false }),
    ]).timeline;

    assert.equal(missingStart.warnings.some((warning) => warning.code === 'TIMELINE_EXECUTION_START_MISSING'), true);
    assert.equal(missingEnd.warnings.some((warning) => warning.code === 'TIMELINE_TERMINAL_EVENT_MISSING'), true);
    assert.equal(duplicateTerminal.status, 'invalid');
    assert.equal(duplicateTerminal.warnings.some((warning) => warning.code === 'TIMELINE_TERMINAL_EVENT_DUPLICATE'), true);
    assert.equal(duplicateTerminal.warnings.some((warning) => warning.code === 'TIMELINE_EVENT_AFTER_TERMINAL'), true);
  });

  it('reports stage lifecycle inconsistencies and canonical order violations', () => {
    const timeline = createTimelineService().build([
      event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, sequence: 0, payload: { mode: 'ai-enabled' } }),
      stage(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, 1, 'build-context'),
      stage(OBSERVABILITY_EVENT_NAMES.STAGE_COMPLETED, 2, 'build-context', { status: 'completed', durationMs: 1, warningCount: 0 }),
      stage(OBSERVABILITY_EVENT_NAMES.STAGE_COMPLETED, 3, 'validate-input', { status: 'completed', durationMs: 1, warningCount: 0 }),
      stage(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, 4, 'execute-provider'),
      stage(OBSERVABILITY_EVENT_NAMES.STAGE_COMPLETED, 5, 'build-context', { status: 'completed', durationMs: 1, warningCount: 0 }),
      event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_COMPLETED, sequence: 6, payload: { status: 'completed', durationMs: 6, warningCount: 0, issueCount: 0 } }),
    ]).timeline;

    assert.equal(timeline.warnings.some((warning) => warning.code === 'TIMELINE_STAGE_START_MISSING'), true);
    assert.equal(timeline.warnings.some((warning) => warning.code === 'TIMELINE_STAGE_END_MISSING'), true);
    assert.equal(timeline.warnings.some((warning) => warning.code === 'TIMELINE_STAGE_DUPLICATE'), true);
    assert.equal(timeline.warnings.some((warning) => warning.code === 'TIMELINE_STAGE_ORDER_INVALID'), true);
  });

  it('preserves sequence order over timestamp order and reports ordering issues', () => {
    const timeline = createTimelineService().build([
      event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, sequence: 0, timestamp: '2026-07-28T14:00:05.000Z', payload: { mode: 'ai-enabled' } }),
      stage(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, 2, 'validate-input'),
      stage(OBSERVABILITY_EVENT_NAMES.STAGE_COMPLETED, 2, 'validate-input', { status: 'completed', durationMs: 1, warningCount: 0 }),
      event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_COMPLETED, sequence: 4, timestamp: '2026-07-28T14:00:01.000Z', payload: { status: 'completed', durationMs: 4, warningCount: 0, issueCount: 0 } }),
    ]).timeline;

    assert.deepEqual(timeline.entries.map((entry) => entry.sequence), [0, 2, 2, 4]);
    assert.equal(timeline.warnings.some((warning) => warning.code === 'TIMELINE_SEQUENCE_DUPLICATE'), true);
    assert.equal(timeline.warnings.some((warning) => warning.code === 'TIMELINE_SEQUENCE_GAP'), true);
    assert.equal(timeline.warnings.some((warning) => warning.code === 'TIMELINE_TIMESTAMP_OUT_OF_ORDER'), true);
  });

  it('reports invalid timestamps and negative durations', () => {
    const timeline = createTimelineService().build([
      event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, sequence: 0, timestamp: '2026-07-28T14:00:03.000Z', payload: { mode: 'ai-enabled' } }),
      event({ name: OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, sequence: 1, timestamp: '2026-07-28T14:00:03.000Z', payload: { stage: 'validate-input' } }),
      event({ name: OBSERVABILITY_EVENT_NAMES.STAGE_COMPLETED, sequence: 2, timestamp: '2026-07-28T14:00:01.000Z', payload: { stage: 'validate-input', status: 'completed', durationMs: 1, warningCount: 0 } }),
      event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_COMPLETED, sequence: 3, timestamp: 'not-a-date', payload: { status: 'completed', durationMs: 3, warningCount: 0, issueCount: 0 } }),
    ]).timeline;

    assert.equal(timeline.warnings.some((warning) => warning.code === 'TIMELINE_TIMESTAMP_INVALID'), true);
    assert.equal(timeline.warnings.some((warning) => warning.code === 'TIMELINE_NEGATIVE_DURATION'), true);
  });

  it('supports query helpers for local timeline inspection', () => {
    const timeline = createTimelineService().build(validEvents()).timeline;

    assert.equal(getEntriesByEventName(timeline, OBSERVABILITY_EVENT_NAMES.STAGE_COMPLETED).length, 3);
    assert.equal(getEntriesByCategory(timeline, 'stage').length, 7);
    assert.equal(getLongestStage(timeline)?.stageId, 'execute-provider');
    assert.equal(getEntriesBetweenSequences(timeline, 3, 5).length, 3);
  });

  it('builds from EventCollector snapshots without retaining collector storage', async () => {
    const collector = new EventCollector();
    const bus = createInMemoryEventBus({ clock: { now: () => new Date('2026-07-28T14:00:00.000Z') } });
    bus.subscribe(collector.subscriber);
    const scope = bus.createExecutionScope('exec_collected');
    await scope.publish(OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, { mode: 'ai-enabled' });
    await scope.publish(OBSERVABILITY_EVENT_NAMES.STAGE_SKIPPED, { stage: 'validate-input', reason: 'test', fallbackActivated: false });
    await scope.publish(OBSERVABILITY_EVENT_NAMES.EXECUTION_CANCELLED, { status: 'cancelled', durationMs: 0, warningCount: 0, issueCount: 1 });

    const snapshot = createTimelineService().buildFromCollection(collector.getExecution('exec_collected')).timeline;
    collector.clearExecution('exec_collected');

    assert.equal(snapshot.status, 'cancelled');
    assert.equal(snapshot.entries.length, 3);
    assert.equal(collector.getExecution('exec_collected').events.length, 0);
  });

  it('isolates concurrent executions and rejects mixed input unless an execution is selected', () => {
    const left = event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, sequence: 0, executionId: 'left', payload: { mode: 'ai-enabled' } });
    const right = event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, sequence: 0, executionId: 'right', payload: { mode: 'ai-enabled' } });
    const service = createTimelineService();

    assert.throws(() => service.build([left, right]), TimelineError);
    const selected = service.buildForExecution('right', [left, right]).timeline;

    assert.equal(selected.executionId, 'right');
    assert.equal(selected.entries.every((entry) => entry.executionId === 'right'), true);
  });

  it('supports strict policy rejection for duplicate sequences', () => {
    assert.throws(
      () => createTimelineService().build([
        event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, sequence: 0, payload: { mode: 'ai-enabled' } }),
        stage(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, 0, 'validate-input'),
      ], { policy: { duplicateEventMode: 'reject' } }),
      TimelineError
    );
  });
});
