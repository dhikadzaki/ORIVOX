import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  DiagnosticError,
  OBSERVABILITY_EVENT_NAMES,
  createDiagnosticRuleRegistry,
  createDiagnosticsService,
  createMetricsService,
  createTimelineService,
  getDiagnosticById,
  getCriticalDiagnostics,
  getDiagnosticsByCategory,
  getDiagnosticsByRuleId,
  getDiagnosticsBySeverity,
  getDiagnosticsForStage,
  getDiagnosticsStatus,
  getEvidence,
  getRecommendations,
  hasCriticalDiagnostics,
  resolveDiagnosticsPolicy,
  type DiagnosticRule,
  type DiagnosticsPolicy,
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
  readonly severity?: ObservabilityEvent['severity'];
}): ObservabilityEvent => Object.freeze({
  id: `evt_${details.executionId ?? 'exec'}_${details.sequence}`,
  name: details.name,
  version: '1.0',
  category: categoryForName(details.name),
  executionId: details.executionId ?? 'exec',
  sequence: details.sequence,
  timestamp: details.timestamp ?? `2026-07-28T14:00:${details.sequence.toString().padStart(2, '0')}.000Z`,
  source: 'test',
  severity: details.severity ?? (details.name.endsWith('.failed') || details.name.endsWith('.rejected') ? 'error' : 'info'),
  payload: Object.freeze(details.payload ?? {}),
  metadata: Object.freeze({ traceLabel: 'safe', apiKey: '[REDACTED]' }),
});

const stage = (name: ObservabilityEventName, sequence: number, stageId: string, payload: EventPayload = {}): ObservabilityEvent =>
  event({ name, sequence, payload: { stage: stageId, ...payload } });

const completedEvents = (): readonly ObservabilityEvent[] => Object.freeze([
  event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, sequence: 0, payload: { mode: 'ai-enabled' } }),
  stage(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, 1, 'execute-provider'),
  event({ name: OBSERVABILITY_EVENT_NAMES.PROVIDER_RESOLVED, sequence: 2, payload: { providerId: 'test-ai' } }),
  event({ name: OBSERVABILITY_EVENT_NAMES.PROVIDER_COMPLETED, sequence: 3, payload: { providerId: 'test-ai', modelId: 'fake-model', durationMs: 3_000, inputTokens: 5, outputTokens: 5, totalTokens: 10, retryCount: 0, success: true } }),
  stage(OBSERVABILITY_EVENT_NAMES.STAGE_COMPLETED, 4, 'execute-provider', { status: 'completed', durationMs: 3_000, warningCount: 0 }),
  stage(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, 5, 'postflight-safety'),
  event({ name: OBSERVABILITY_EVENT_NAMES.SAFETY_POSTFLIGHT_COMPLETED, sequence: 6, payload: { stage: 'postflight', disposition: 'allow', passed: true, score: 1, threatCount: 0 } }),
  stage(OBSERVABILITY_EVENT_NAMES.STAGE_COMPLETED, 7, 'postflight-safety', { status: 'completed', durationMs: 2_000, warningCount: 0 }),
  stage(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, 8, 'calculate-confidence'),
  event({ name: OBSERVABILITY_EVENT_NAMES.CONFIDENCE_COMPLETED, sequence: 9, payload: { overallScore: 0.86, overallLabel: 'high', scoredSuggestions: 2, factorCount: 4, overrideCount: 0, capApplied: false, explanationAvailable: true } }),
  stage(OBSERVABILITY_EVENT_NAMES.STAGE_COMPLETED, 10, 'calculate-confidence', { status: 'completed', durationMs: 2_000, warningCount: 0 }),
  event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_COMPLETED, sequence: 11, payload: { status: 'completed', durationMs: 11_000, warningCount: 0, issueCount: 0 } }),
]);

const buildDiagnostics = (events: readonly ObservabilityEvent[], options: { readonly createdAt?: string; readonly policy?: Partial<DiagnosticsPolicy>; readonly rules?: readonly DiagnosticRule[] } = {}) => {
  const timeline = createTimelineService().build(events, { createdAt: '2026-07-28T15:00:00.000Z' }).timeline;
  const metrics = createMetricsService().build(timeline, { events, createdAt: '2026-07-28T15:00:01.000Z' }).metrics;
  const diagnostics = createDiagnosticsService().build({
    timeline,
    metrics,
    policy: options.policy,
    rules: options.rules,
    createdAt: options.createdAt ?? '2026-07-28T15:00:02.000Z',
  }).diagnostics;
  return { timeline, metrics, diagnostics };
};

describe('AI observability diagnostics engine', () => {
  it('builds an immutable healthy diagnostics snapshot from timeline and metrics', () => {
    const { timeline, metrics, diagnostics } = buildDiagnostics(completedEvents());

    assert.equal(diagnostics.executionId, 'exec');
    assert.equal(diagnostics.status, 'healthy');
    assert.equal(diagnostics.summary.total, 0);
    assert.equal(diagnostics.validation.valid, true);
    assert.equal(getDiagnosticsStatus(diagnostics), 'healthy');
    assert.equal(JSON.stringify(diagnostics).includes('schemaVersion'), true);
    assert.throws(() => { (diagnostics.diagnostics as unknown as unknown[]).push({}); }, TypeError);
    assert.equal(timeline.executionId, metrics.executionId);
  });

  it('detects provider failure and fallback activation without mutating sources', () => {
    const source = Object.freeze([
      event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, sequence: 0, payload: { mode: 'ai-enabled' } }),
      stage(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, 1, 'execute-provider'),
      event({ name: OBSERVABILITY_EVENT_NAMES.PROVIDER_FAILED, sequence: 2, payload: { providerId: 'test-ai', code: 'NETWORK_ERROR', retryable: true, timeout: false } }),
      stage(OBSERVABILITY_EVENT_NAMES.STAGE_FAILED, 3, 'execute-provider', { code: 'AI_PROVIDER_EXECUTION_FAILED', durationMs: 2, retryable: true, fallbackAvailable: true }),
      event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_FALLBACK_ACTIVATED, sequence: 4, payload: { reason: 'provider failed', stage: 'execute-provider' } }),
      event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_COMPLETED_WITH_WARNINGS, sequence: 5, payload: { status: 'deterministic-fallback', durationMs: 5, warningCount: 1, issueCount: 1 } }),
    ]);
    const { timeline, metrics, diagnostics } = buildDiagnostics(source);
    const timelineJson = JSON.stringify(timeline);
    const metricsJson = JSON.stringify(metrics);

    assert.equal(getDiagnosticsByCategory(diagnostics, 'provider').some((item) => item.ruleId === 'DIAG_PROVIDER_FAILED'), true);
    assert.equal(getDiagnosticsByCategory(diagnostics, 'fallback').some((item) => item.ruleId === 'DIAG_FALLBACK_ACTIVATED'), true);
    assert.equal(getDiagnosticsByRuleId(diagnostics, 'DIAG_PROVIDER_FAILED').length, 1);
    assert.equal(diagnostics.status, 'unhealthy');
    assert.equal(JSON.stringify(timeline), timelineJson);
    assert.equal(JSON.stringify(metrics), metricsJson);
  });

  it('detects safety rejection and low confidence with critical query helpers', () => {
    const { diagnostics } = buildDiagnostics(Object.freeze([
      event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, sequence: 0, payload: { mode: 'ai-enabled' } }),
      event({ name: OBSERVABILITY_EVENT_NAMES.SAFETY_POSTFLIGHT_REJECTED, sequence: 1, payload: { stage: 'postflight', disposition: 'reject', threatCount: 1 }, severity: 'error' }),
      event({ name: OBSERVABILITY_EVENT_NAMES.CONFIDENCE_COMPLETED, sequence: 2, payload: { overallScore: 0.3, overallLabel: 'low', scoredSuggestions: 1, factorCount: 2 } }),
      event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_FAILED, sequence: 3, payload: { status: 'failed', code: 'SAFETY_REJECTED' }, severity: 'error' }),
    ]));

    assert.equal(hasCriticalDiagnostics(diagnostics), true);
    assert.equal(getCriticalDiagnostics(diagnostics)[0]?.ruleId, 'DIAG_SAFETY_REJECTED');
    assert.equal(getDiagnosticsBySeverity(diagnostics, 'warning').some((item) => item.ruleId === 'DIAG_CONFIDENCE_LOW'), true);
    assert(getRecommendations(diagnostics).length > 0);
    assert(getEvidence(diagnostics).length > 0);
  });

  it('rejects timeline and metrics execution ID mismatch', () => {
    const left = createTimelineService().build(completedEvents()).timeline;
    const rightEvents = completedEvents().map((item) => ({ ...item, id: item.id.replace('exec', 'right'), executionId: 'right' } as ObservabilityEvent));
    const right = createMetricsService().buildFromEvents(rightEvents).metrics;

    assert.throws(
      () => createDiagnosticsService().build(left, right),
      (error: unknown) => error instanceof DiagnosticError && error.code === 'DIAGNOSTICS_EXECUTION_ID_MISMATCH'
    );
  });

  it('sanitizes metadata and keeps sensitive content out of snapshots', () => {
    const timeline = createTimelineService().build(completedEvents()).timeline;
    const metrics = createMetricsService().build(timeline, { events: completedEvents() }).metrics;
    const diagnostics = createDiagnosticsService().build({
      timeline,
      metrics,
      metadata: { requestId: 'safe', apiKey: 'secret', rawPrompt: 'hidden', nested: { authorization: 'Bearer secret', safe: true } },
    }).diagnostics;
    const json = JSON.stringify(diagnostics);

    assert.equal(diagnostics.metadata.requestId, 'safe');
    assert.equal('apiKey' in diagnostics.metadata, false);
    assert.equal('rawPrompt' in diagnostics.metadata, false);
    assert.equal(json.includes('secret'), false);
    assert.equal(json.includes('rawPrompt'), false);
    assert.equal(json.includes('authorization'), false);
  });

  it('uses injected clock and keeps concurrent builds isolated', async () => {
    const service = createDiagnosticsService({ clock: { now: () => new Date('2026-07-28T16:00:00.000Z') } });
    const leftTimeline = createTimelineService().build(completedEvents()).timeline;
    const leftMetrics = createMetricsService().buildFromEvents(completedEvents()).metrics;
    const rightEvents = completedEvents().map((item) => ({ ...item, id: item.id.replace('exec', 'right'), executionId: 'right' } as ObservabilityEvent));
    const rightTimeline = createTimelineService().build(rightEvents).timeline;
    const rightMetrics = createMetricsService().buildFromEvents(rightEvents).metrics;

    const [left, right] = await Promise.all([
      Promise.resolve(service.build(leftTimeline, leftMetrics).diagnostics),
      Promise.resolve(service.build(rightTimeline, rightMetrics).diagnostics),
    ]);

    assert.equal(left.createdAt, '2026-07-28T16:00:00.000Z');
    assert.equal(right.createdAt, '2026-07-28T16:00:00.000Z');
    assert.equal(left.executionId, 'exec');
    assert.equal(right.executionId, 'right');
  });

  it('resolves rule policy filters through the registry', () => {
    const registry = createDiagnosticRuleRegistry();
    const rules = registry.resolve(resolveDiagnosticsPolicy({ disabledRules: ['DIAG_PROVIDER_FAILED'] }));

    assert(rules.length > 0);
    assert.equal(registry.has('DIAG_PROVIDER_FAILED'), true);
    assert.equal(rules.some((rule) => rule.id === 'DIAG_PROVIDER_FAILED'), false);
  });

  it('supports custom diagnostic rules and lookup helpers', () => {
    const customRule: DiagnosticRule = {
      id: 'DIAG_CUSTOM_TEST_RULE',
      version: '1.0',
      category: 'general',
      defaultSeverity: 'warning',
      requiredInputs: Object.freeze(['metrics'] as const),
      title: 'Custom test rule',
      description: 'Custom rule emitted by a caller.',
      evaluate: ({ metrics }) => ({
        status: 'warning',
        stageId: metrics.stages[0]?.stageId,
        evidence: Object.freeze([{ label: 'Custom value', value: true, source: 'rule', stageId: metrics.stages[0]?.stageId }]),
        recommendations: Object.freeze([{ code: 'CUSTOM_TEST_ACTION', title: 'Review custom rule', description: 'Review custom rule output.', priority: 'medium', category: 'general', relatedRuleId: 'DIAG_CUSTOM_TEST_RULE' }]),
      }),
    };
    const { diagnostics } = buildDiagnostics(completedEvents(), { rules: [customRule] });
    const custom = getDiagnosticsByRuleId(diagnostics, 'DIAG_CUSTOM_TEST_RULE')[0];

    assert(custom !== undefined);
    assert.equal(getDiagnosticById(diagnostics, custom.diagnosticId)?.ruleId, 'DIAG_CUSTOM_TEST_RULE');
    assert.equal(getDiagnosticsForStage(diagnostics, 'execute-provider').some((item) => item.ruleId === 'DIAG_CUSTOM_TEST_RULE'), true);
  });

  it('keeps deterministic diagnostic identity and supports rule disabling', () => {
    const source = Object.freeze([
      event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, sequence: 0, payload: { mode: 'ai-enabled' } }),
      stage(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, 1, 'execute-provider'),
      event({ name: OBSERVABILITY_EVENT_NAMES.PROVIDER_FAILED, sequence: 2, payload: { providerId: 'test-ai', code: 'NETWORK_ERROR', retryable: true, timeout: false } }),
      stage(OBSERVABILITY_EVENT_NAMES.STAGE_FAILED, 3, 'execute-provider', { code: 'AI_PROVIDER_EXECUTION_FAILED', durationMs: 2, retryable: true }),
      event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_FAILED, sequence: 4, payload: { status: 'failed', code: 'AI_PROVIDER_EXECUTION_FAILED' }, severity: 'error' }),
    ]);
    const left = buildDiagnostics(source).diagnostics;
    const right = buildDiagnostics(source).diagnostics;
    const disabled = buildDiagnostics(source, { policy: { disabledRules: ['DIAG_PROVIDER_FAILED'] } }).diagnostics;

    assert.equal(getDiagnosticsByRuleId(left, 'DIAG_PROVIDER_FAILED')[0]?.diagnosticId, getDiagnosticsByRuleId(right, 'DIAG_PROVIDER_FAILED')[0]?.diagnosticId);
    assert.equal(getDiagnosticsByRuleId(disabled, 'DIAG_PROVIDER_FAILED').length, 0);
  });
});
