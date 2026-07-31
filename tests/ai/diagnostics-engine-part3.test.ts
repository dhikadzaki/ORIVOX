import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import {
  DEFAULT_DIAGNOSTIC_RULES,
  DEFAULT_DIAGNOSTICS_THRESHOLDS,
  DIAGNOSTIC_CATEGORIES,
  DIAGNOSTIC_SEVERITY_RANK,
  DiagnosticError,
  OBSERVABILITY_EVENT_NAMES,
  compareDiagnosticSeverity,
  containsForbiddenDiagnosticContent,
  createAiConfidenceEngine,
  createAiProviderRegistry,
  createDiagnosticRuleRegistry,
  createDiagnosticsService,
  createMetricsService,
  createResponseParser,
  createSafetyEngine,
  createTimelineService,
  getAllDiagnostics,
  getByCategory,
  getByProvider,
  getByRuleId,
  getBySeverity,
  getByStage,
  getCriticalDiagnostics,
  getDiagnosticsByStatus,
  getDiagnosticsForProvider,
  getErrorDiagnostics,
  getEvidence,
  getRecommendations,
  getRecommendationsByPriority,
  hasErrorDiagnostics,
  hasWarningDiagnostics,
  isHealthy,
  isPartial,
  resolveDiagnosticsPolicy,
  validateDiagnostics,
  type Diagnostic,
  type DiagnosticCategory,
  type DiagnosticRule,
  type DiagnosticsPolicy,
  type DiagnosticsSnapshot,
  type EventPayload,
  type MetricCategory,
  type MetricValidationIssue,
  type MetricWarning,
  type MetricWarningCode,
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
  source: 'diagnostics-part3-test',
  severity: details.severity ?? (details.name.endsWith('.failed') || details.name.endsWith('.rejected') || details.name.endsWith('.timeout') ? 'error' : 'info'),
  payload: Object.freeze(details.payload ?? {}),
  metadata: Object.freeze(details.metadata ?? { traceLabel: 'safe-trace', apiKey: '[REDACTED]' }),
});

const stageEvent = (name: ObservabilityEventName, sequence: number, stageId: string, payload: EventPayload = {}, executionId = 'exec'): ObservabilityEvent =>
  event({ name, sequence, executionId, payload: { stage: stageId, ...payload } });

const completeEvents = (executionId = 'exec'): readonly ObservabilityEvent[] => Object.freeze([
  event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, sequence: 0, executionId, payload: { mode: 'ai-enabled' } }),
  stageEvent(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, 1, 'validate-input', {}, executionId),
  stageEvent(OBSERVABILITY_EVENT_NAMES.STAGE_COMPLETED, 2, 'validate-input', { status: 'completed', durationMs: 1000, warningCount: 0 }, executionId),
  stageEvent(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, 3, 'preflight-safety', {}, executionId),
  event({ name: OBSERVABILITY_EVENT_NAMES.SAFETY_PREFLIGHT_COMPLETED, sequence: 4, executionId, payload: { stage: 'preflight', disposition: 'allow', passed: true, score: 1, threatCount: 0 } }),
  stageEvent(OBSERVABILITY_EVENT_NAMES.STAGE_COMPLETED, 5, 'preflight-safety', { status: 'completed', durationMs: 2000, warningCount: 0 }, executionId),
  stageEvent(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, 6, 'execute-provider', {}, executionId),
  event({ name: OBSERVABILITY_EVENT_NAMES.PROVIDER_RESOLVED, sequence: 7, executionId, payload: { providerId: 'test-ai', capabilityCount: 1 } }),
  event({ name: OBSERVABILITY_EVENT_NAMES.PROVIDER_STARTED, sequence: 8, executionId, payload: { providerId: 'test-ai', requestId: 'req-safe-1' } }),
  event({ name: OBSERVABILITY_EVENT_NAMES.PROVIDER_COMPLETED, sequence: 9, executionId, payload: { providerId: 'test-ai', modelId: 'fake-model', durationMs: 4000, inputTokens: 11, outputTokens: 12, totalTokens: 23, finishReason: 'stop', retryCount: 0, success: true, requestId: 'req-safe-1', rawResponse: 'hidden provider response' } }),
  stageEvent(OBSERVABILITY_EVENT_NAMES.STAGE_COMPLETED, 10, 'execute-provider', { status: 'completed', durationMs: 4000, warningCount: 0 }, executionId),
  stageEvent(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, 11, 'parse-response', {}, executionId),
  event({ name: OBSERVABILITY_EVENT_NAMES.PARSER_COMPLETED, sequence: 12, executionId, payload: { success: true, outputSizeBytes: 128, warningCount: 0, recoveredIssueCount: 0 } }),
  stageEvent(OBSERVABILITY_EVENT_NAMES.STAGE_COMPLETED, 13, 'parse-response', { status: 'completed', durationMs: 2000, warningCount: 0 }, executionId),
  stageEvent(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, 14, 'postflight-safety', {}, executionId),
  event({ name: OBSERVABILITY_EVENT_NAMES.SAFETY_POSTFLIGHT_COMPLETED, sequence: 15, executionId, payload: { stage: 'postflight', disposition: 'allow', passed: true, score: 1, threatCount: 0 } }),
  stageEvent(OBSERVABILITY_EVENT_NAMES.STAGE_COMPLETED, 16, 'postflight-safety', { status: 'completed', durationMs: 2000, warningCount: 0 }, executionId),
  stageEvent(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, 17, 'calculate-confidence', {}, executionId),
  event({ name: OBSERVABILITY_EVENT_NAMES.CONFIDENCE_COMPLETED, sequence: 18, executionId, payload: { overallScore: 0.86, overallLabel: 'high', scoredSuggestions: 2, factorCount: 4, overrideCount: 0, capApplied: false, floorApplied: false, explanationAvailable: true } }),
  stageEvent(OBSERVABILITY_EVENT_NAMES.STAGE_COMPLETED, 19, 'calculate-confidence', { status: 'completed', durationMs: 2000, warningCount: 0 }, executionId),
  event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_COMPLETED, sequence: 20, executionId, payload: { status: 'completed', durationMs: 20_000, warningCount: 0, issueCount: 0 } }),
]);

const deterministicOnlyEvents = (executionId = 'deterministic'): readonly ObservabilityEvent[] => Object.freeze([
  event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, sequence: 0, executionId, payload: { mode: 'deterministic-only' } }),
  stageEvent(OBSERVABILITY_EVENT_NAMES.STAGE_SKIPPED, 1, 'execute-provider', { reason: 'deterministic-only', fallbackActivated: false }, executionId),
  stageEvent(OBSERVABILITY_EVENT_NAMES.STAGE_SKIPPED, 2, 'calculate-confidence', { reason: 'deterministic-only', fallbackActivated: false }, executionId),
  event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_COMPLETED, sequence: 3, executionId, payload: { status: 'completed', durationMs: 3000, warningCount: 0, issueCount: 0 } }),
]);

const fallbackEvents = (executionId = 'fallback'): readonly ObservabilityEvent[] => Object.freeze([
  event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, sequence: 0, executionId, payload: { mode: 'ai-enabled' } }),
  stageEvent(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, 1, 'execute-provider', {}, executionId),
  event({ name: OBSERVABILITY_EVENT_NAMES.PROVIDER_RETRY, sequence: 2, executionId, payload: { providerId: 'test-ai', attemptId: 'attempt-1', retryable: true } }),
  event({ name: OBSERVABILITY_EVENT_NAMES.PROVIDER_FAILED, sequence: 3, executionId, payload: { providerId: 'test-ai', code: 'NETWORK_ERROR', retryable: true, timeout: false, stack: 'hidden stack' } }),
  stageEvent(OBSERVABILITY_EVENT_NAMES.STAGE_FAILED, 4, 'execute-provider', { code: 'AI_PROVIDER_EXECUTION_FAILED', durationMs: 3000, retryable: true, fallbackAvailable: true }, executionId),
  event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_FALLBACK_ACTIVATED, sequence: 5, executionId, payload: { reason: 'provider failed', stage: 'execute-provider', degradedMode: 'deterministic', retryable: true, rawCause: 'hidden cause' } }),
  stageEvent(OBSERVABILITY_EVENT_NAMES.STAGE_SKIPPED, 6, 'parse-response', { reason: 'provider failed', fallbackActivated: true }, executionId),
  event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_COMPLETED_WITH_WARNINGS, sequence: 7, executionId, payload: { status: 'deterministic-fallback', durationMs: 7000, warningCount: 1, issueCount: 1 } }),
]);

const buildDiagnostics = (events: readonly ObservabilityEvent[], options: {
  readonly policy?: Partial<DiagnosticsPolicy>;
  readonly rules?: readonly DiagnosticRule[];
  readonly metadata?: EventPayload;
} = {}) => {
  const timeline = createTimelineService().build(events, { createdAt }).timeline;
  const metrics = createMetricsService().build(timeline, { events, createdAt }).metrics;
  const diagnostics = createDiagnosticsService({ clock: { now: () => new Date(createdAt) } }).build({
    timeline,
    metrics,
    policy: options.policy,
    rules: options.rules,
    metadata: options.metadata,
    createdAt,
  }).diagnostics;
  return { timeline, metrics, diagnostics };
};

const patchMetrics = (metrics: MetricsSnapshot, patch: Partial<MetricsSnapshot>): MetricsSnapshot => Object.freeze({ ...metrics, ...patch }) as MetricsSnapshot;

const metricWarning = (metrics: MetricsSnapshot, code: MetricWarningCode, category: MetricCategory = 'execution'): MetricWarning => Object.freeze({
  code,
  message: code,
  executionId: metrics.executionId,
  category,
});

const validationIssue = (metrics: MetricsSnapshot, code: string, category: MetricCategory): MetricValidationIssue => Object.freeze({
  code,
  message: code,
  executionId: metrics.executionId,
  category,
});

const withPatchedMetrics = (patcher: (metrics: MetricsSnapshot) => MetricsSnapshot, options: { readonly policy?: Partial<DiagnosticsPolicy>; readonly events?: readonly ObservabilityEvent[] } = {}) => {
  const source = buildDiagnostics(options.events ?? completeEvents(), { policy: options.policy });
  const patched = patcher(source.metrics);
  const diagnostics = createDiagnosticsService({ clock: { now: () => new Date(createdAt) } }).build({
    timeline: source.timeline,
    metrics: patched,
    policy: options.policy,
    createdAt,
  }).diagnostics;
  return { ...source, metrics: patched, diagnostics };
};

const expectRule = (snapshot: DiagnosticsSnapshot, ruleId: string): Diagnostic => {
  const diagnostic = getByRuleId(snapshot, ruleId)[0];
  assert(diagnostic, `Expected diagnostic rule ${ruleId}`);
  return diagnostic;
};

const hasRule = (snapshot: DiagnosticsSnapshot, ruleId: string): boolean => getByRuleId(snapshot, ruleId).length > 0;

const assertNoForbiddenOutput = (snapshot: DiagnosticsSnapshot): void => {
  const json = JSON.stringify(snapshot);
  for (const forbidden of ['apiKey', 'Bearer ', 'password', 'secret-value', 'rawPrompt', 'developerPrompt', 'systemPrompt', 'rawResponse', 'raw provider', 'chainOfThought', 'reasoningTrace', 'authorization', 'cookie-value', 'sdkObject']) {
    assert.equal(json.includes(forbidden), false, forbidden);
  }
  assert.equal(containsForbiddenDiagnosticContent(snapshot), false);
};

describe('AI observability diagnostics engine Part 3 contracts', () => {
  it('audits diagnostics contracts and repository test conventions', () => {
    const { diagnostics } = buildDiagnostics(completeEvents());
    const policy = resolveDiagnosticsPolicy({ slowExecutionMs: 1234 });
    const registry = createDiagnosticRuleRegistry();

    assert.deepEqual(DIAGNOSTIC_CATEGORIES, ['lifecycle', 'performance', 'provider', 'token', 'safety', 'confidence', 'retry', 'fallback', 'general']);
    assert.equal(DIAGNOSTIC_SEVERITY_RANK.critical > DIAGNOSTIC_SEVERITY_RANK.error, true);
    assert.equal(compareDiagnosticSeverity('critical', 'warning') > 0, true);
    assert.equal(policy.thresholds.slowExecutionWarningMs, 1234);
    assert.equal(DEFAULT_DIAGNOSTICS_THRESHOLDS.lowConfidenceWarning, 0.5);
    assert.equal(DEFAULT_DIAGNOSTIC_RULES.every((rule) => rule.id.startsWith('DIAG_') && rule.version === '1.0'), true);
    assert.equal(new Set(DEFAULT_DIAGNOSTIC_RULES.map((rule) => rule.id)).size, DEFAULT_DIAGNOSTIC_RULES.length);
    assert.equal(registry.has('DIAG_PROVIDER_FAILED'), true);
    assert.equal(diagnostics.validation.checkedRules.length > 0, true);
    assert.equal('duplicateCount' in diagnostics.validation, true);
    assert.equal(diagnostics.schemaVersion, '1.0');
    assert.equal(Object.isFrozen(diagnostics), true);
    assert.doesNotThrow(() => JSON.stringify(diagnostics));
  });

  it('covers lifecycle diagnostics for complete, incomplete, terminal, stage, duplicate, and ordering cases', () => {
    const complete = buildDiagnostics(completeEvents()).diagnostics;
    const incomplete = buildDiagnostics(Object.freeze([
      event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, sequence: 0, payload: { mode: 'ai-enabled' } }),
    ])).diagnostics;
    const duplicateTerminal = buildDiagnostics(Object.freeze([
      event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, sequence: 0, payload: { mode: 'ai-enabled' } }),
      event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_FAILED, sequence: 1, payload: { status: 'failed', code: 'ERR' }, severity: 'error' }),
      event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_COMPLETED, sequence: 2, payload: { status: 'completed', durationMs: 1000, warningCount: 0, issueCount: 0 } }),
      stageEvent(OBSERVABILITY_EVENT_NAMES.STAGE_SKIPPED, 3, 'finalize-result', { reason: 'late', fallbackActivated: false }),
    ])).diagnostics;
    const stageIssues = buildDiagnostics(Object.freeze([
      event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, sequence: 0, payload: { mode: 'ai-enabled' } }),
      stageEvent(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, 1, 'build-context'),
      stageEvent(OBSERVABILITY_EVENT_NAMES.STAGE_COMPLETED, 2, 'build-context', { status: 'completed', durationMs: 1000, warningCount: 0 }),
      stageEvent(OBSERVABILITY_EVENT_NAMES.STAGE_COMPLETED, 3, 'validate-input', { status: 'completed', durationMs: 1000, warningCount: 0 }),
      stageEvent(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, 4, 'execute-provider'),
      stageEvent(OBSERVABILITY_EVENT_NAMES.STAGE_COMPLETED, 5, 'build-context', { status: 'completed', durationMs: 1000, warningCount: 0 }),
      event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_COMPLETED, sequence: 6, payload: { status: 'completed', durationMs: 6000, warningCount: 0, issueCount: 0 } }),
    ])).diagnostics;
    const missingRequiredStage = buildDiagnostics(Object.freeze([
      event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, sequence: 0, payload: { mode: 'ai-enabled' } }),
      event({ name: OBSERVABILITY_EVENT_NAMES.CONFIDENCE_COMPLETED, sequence: 1, payload: { overallScore: 0.9, overallLabel: 'high', factorCount: 1 } }),
      event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_COMPLETED, sequence: 2, payload: { status: 'completed', durationMs: 2000, warningCount: 0, issueCount: 0 } }),
    ])).diagnostics;

    assert.equal(complete.summary.total, 0);
    assert.equal(expectRule(incomplete, 'DIAG_LIFECYCLE_INCOMPLETE').category, 'lifecycle');
    assert.equal(expectRule(duplicateTerminal, 'DIAG_TERMINAL_SEQUENCE_INVALID').severity, 'error');
    assert.equal(hasRule(stageIssues, 'DIAG_STAGE_REQUIRED_MISSING'), true);
    assert.equal(hasRule(stageIssues, 'DIAG_STAGE_DUPLICATE'), true);
    assert.equal(hasRule(stageIssues, 'DIAG_STAGE_ORDER_INVALID'), true);
    assert.equal(hasRule(stageIssues, 'DIAG_STAGE_LIFECYCLE_INCOMPLETE'), true);
    assert.equal(hasRule(missingRequiredStage, 'DIAG_STAGE_REQUIRED_MISSING'), true);
    assert.equal(expectRule(stageIssues, 'DIAG_STAGE_ORDER_INVALID').evidence[0]?.source, 'timeline');
    assert.equal(expectRule(stageIssues, 'DIAG_STAGE_ORDER_INVALID').recommendations.length > 0, true);
    assert.deepEqual(getByCategory(stageIssues, 'lifecycle').map((item) => item.category).filter((category) => category !== 'lifecycle'), []);
  });

  it('covers performance diagnostics without fabricating durations or crossing executions', () => {
    const slow = withPatchedMetrics((metrics) => patchMetrics(metrics, {
      execution: Object.freeze({ ...metrics.execution, durationMs: 130_000, warningCount: 4, executionStatus: 'completed-with-warnings' }),
      provider: Object.freeze({ ...metrics.provider, latencyMs: 110_000 }),
      stages: Object.freeze(metrics.stages.map((stage) => stage.stageId === 'execute-provider' ? Object.freeze({ ...stage, durationMs: 90_000 }) : stage)),
    }), { policy: { includeInfo: true } }).diagnostics;
    const multipleSlowStages = withPatchedMetrics((metrics) => patchMetrics(metrics, {
      stages: Object.freeze(metrics.stages.map((stage) => stage.stageId === 'execute-provider' || stage.stageId === 'parse-response' ? Object.freeze({ ...stage, durationMs: 20_000 }) : stage)),
    })).diagnostics;
    const invalidDuration = withPatchedMetrics((metrics) => patchMetrics(metrics, { warnings: Object.freeze([...metrics.warnings, metricWarning(metrics, 'METRICS_DURATION_INVALID', 'execution')]) })).diagnostics;
    const unavailableDuration = withPatchedMetrics((metrics) => patchMetrics(metrics, {
      execution: Object.freeze({ ...metrics.execution, durationMs: undefined }),
      warnings: Object.freeze([...metrics.warnings, metricWarning(metrics, 'METRICS_DURATION_UNAVAILABLE', 'execution')]),
    }), { policy: { includeInfo: true } }).diagnostics;
    const zeroDuration = withPatchedMetrics((metrics) => patchMetrics(metrics, {
      execution: Object.freeze({ ...metrics.execution, durationMs: 0 }),
      provider: Object.freeze({ ...metrics.provider, latencyMs: 0 }),
    })).diagnostics;
    const right = buildDiagnostics(completeEvents('right')).diagnostics;

    assert.equal(expectRule(slow, 'DIAG_SLOW_EXECUTION').severity, 'error');
    assert.equal(expectRule(slow, 'DIAG_SLOW_STAGE').severity, 'error');
    assert.equal(hasRule(slow, 'DIAG_SLOWEST_STAGE'), true);
    assert.equal(hasRule(slow, 'DIAG_PROVIDER_DOMINATES_EXECUTION'), true);
    assert.equal(hasRule(slow, 'DIAG_HIGH_WARNING_DENSITY'), true);
    assert.equal(hasRule(slow, 'DIAG_DEGRADED_EXECUTION'), true);
    assert.equal(getByRuleId(multipleSlowStages, 'DIAG_SLOW_STAGE').length, 2);
    assert.equal(hasRule(invalidDuration, 'DIAG_DURATION_INVALID'), true);
    assert.equal(hasRule(unavailableDuration, 'DIAG_DURATION_UNAVAILABLE'), true);
    assert.equal(hasRule(zeroDuration, 'DIAG_SLOW_EXECUTION'), false);
    assert.equal(right.executionId, 'right');
    assert.equal(getAllDiagnostics(right).every((diagnostic) => diagnostic.executionId === 'right'), true);
  });

  it('covers provider diagnostics and keeps provider secrets out of output', () => {
    const timeout = withPatchedMetrics((metrics) => patchMetrics(metrics, { provider: Object.freeze({ ...metrics.provider, timedOut: true, failed: true, failureCode: 'TIMEOUT', success: false }) })).diagnostics;
    const unavailable = withPatchedMetrics((metrics) => patchMetrics(metrics, { provider: Object.freeze({ ...metrics.provider, availability: 'unavailable', providerId: undefined, executed: true }) })).diagnostics;
    const retries = withPatchedMetrics((metrics) => patchMetrics(metrics, { provider: Object.freeze({ ...metrics.provider, retryCount: 2 }) })).diagnostics;
    const exhausted = withPatchedMetrics((metrics) => patchMetrics(metrics, { provider: Object.freeze({ ...metrics.provider, retryCount: 2, failed: true, success: false, failureCode: 'NETWORK_ERROR' }) })).diagnostics;
    const latencyWarning = withPatchedMetrics((metrics) => patchMetrics(metrics, { provider: Object.freeze({ ...metrics.provider, latencyMs: 11_000 }) })).diagnostics;
    const latencyCritical = withPatchedMetrics((metrics) => patchMetrics(metrics, { provider: Object.freeze({ ...metrics.provider, latencyMs: 61_000 }) })).diagnostics;
    const incomplete = withPatchedMetrics((metrics) => patchMetrics(metrics, { warnings: Object.freeze([...metrics.warnings, metricWarning(metrics, 'METRICS_PROVIDER_DATA_INCOMPLETE', 'provider')]) })).diagnostics;
    const inconsistent = buildDiagnostics(completeEvents().map((item) => item.name === OBSERVABILITY_EVENT_NAMES.PROVIDER_COMPLETED ? event({ name: item.name, sequence: item.sequence, payload: { ...item.payload, durationMs: 1, providerId: 'test-ai', success: true } }) : item)).diagnostics;
    const deterministic = buildDiagnostics(deterministicOnlyEvents()).diagnostics;

    assert.equal(hasRule(timeout, 'DIAG_PROVIDER_TIMEOUT'), true);
    assert.equal(hasRule(unavailable, 'DIAG_PROVIDER_UNAVAILABLE'), true);
    assert.equal(hasRule(retries, 'DIAG_PROVIDER_RETRIES'), true);
    assert.equal(hasRule(exhausted, 'DIAG_PROVIDER_RETRY_EXHAUSTED'), true);
    assert.equal(expectRule(latencyWarning, 'DIAG_PROVIDER_LATENCY_HIGH').severity, 'warning');
    assert.equal(expectRule(latencyCritical, 'DIAG_PROVIDER_LATENCY_HIGH').severity, 'error');
    assert.equal(hasRule(exhausted, 'DIAG_PROVIDER_FAILED'), true);
    assert.equal(hasRule(incomplete, 'DIAG_PROVIDER_DATA_INCOMPLETE'), true);
    assert.equal(hasRule(inconsistent, 'DIAG_PROVIDER_LATENCY_INCONSISTENT'), true);
    assert.equal(getByCategory(deterministic, 'provider').length, 0);
    assertNoForbiddenOutput(exhausted);
  });

  it('covers token diagnostics and preserves unavailable versus zero semantics', () => {
    const unavailable = withPatchedMetrics((metrics) => patchMetrics(metrics, { tokens: Object.freeze({ ...metrics.tokens, availability: 'unavailable', totalTokens: undefined, calculatedTotal: undefined }) }), { policy: { includeInfo: true } }).diagnostics;
    const inconsistent = withPatchedMetrics((metrics) => patchMetrics(metrics, { tokens: Object.freeze({ ...metrics.tokens, totalTokens: 50, calculatedTotal: 23, consistency: 'inconsistent' }) })).diagnostics;
    const invalid = withPatchedMetrics((metrics) => patchMetrics(metrics, { warnings: Object.freeze([...metrics.warnings, metricWarning(metrics, 'METRICS_TOKEN_VALUE_INVALID', 'token')]) })).diagnostics;
    const high = withPatchedMetrics((metrics) => patchMetrics(metrics, { tokens: Object.freeze({ ...metrics.tokens, totalTokens: 80_000, calculatedTotal: 80_000, consistency: 'consistent' }) })).diagnostics;
    const reasoningAndCached = withPatchedMetrics((metrics) => patchMetrics(metrics, { tokens: Object.freeze({ ...metrics.tokens, cachedTokens: 10, cachedInputTokens: 10, reasoningTokens: 20, totalTokens: 43, calculatedTotal: 43, consistency: 'consistent' }) }), { policy: { includeInfo: true } }).diagnostics;
    const deterministic = buildDiagnostics(deterministicOnlyEvents(), { policy: { includeInfo: true } }).diagnostics;

    assert.equal(hasRule(unavailable, 'DIAG_TOKEN_USAGE_UNAVAILABLE'), true);
    assert.equal(expectRule(unavailable, 'DIAG_TOKEN_USAGE_UNAVAILABLE').evidence.some((item) => item.value === 0), false);
    assert.equal(hasRule(inconsistent, 'DIAG_TOKEN_TOTAL_INCONSISTENT'), true);
    assert.equal(hasRule(invalid, 'DIAG_TOKEN_VALUE_INVALID'), true);
    assert.equal(expectRule(high, 'DIAG_TOKEN_USAGE_HIGH').severity, 'error');
    assert.equal(hasRule(reasoningAndCached, 'DIAG_REASONING_TOKENS_USED'), true);
    assert.equal(hasRule(reasoningAndCached, 'DIAG_CACHED_TOKENS_USED'), true);
    assert.equal(getByCategory(deterministic, 'token').length, 0);
    assert.equal(JSON.stringify(high).includes('price'), false);
  });

  it('covers safety diagnostics without exposing unsafe payloads or reinterpreting safety results', () => {
    const warning = buildDiagnostics(Object.freeze([
      ...completeEvents().filter((item) => item.name !== OBSERVABILITY_EVENT_NAMES.SAFETY_PREFLIGHT_COMPLETED && item.name !== OBSERVABILITY_EVENT_NAMES.SAFETY_POSTFLIGHT_COMPLETED),
      event({ name: OBSERVABILITY_EVENT_NAMES.SAFETY_PREFLIGHT_COMPLETED, sequence: 4, payload: { stage: 'preflight', disposition: 'allow-with-warning', passed: true, score: 0.6, threatCount: 1, rawPrompt: 'hidden' }, severity: 'warning' }),
      event({ name: OBSERVABILITY_EVENT_NAMES.SAFETY_POSTFLIGHT_COMPLETED, sequence: 15, payload: { stage: 'postflight', disposition: 'require-review', passed: true, score: 0.5, threatCount: 2 }, severity: 'warning' }),
    ])).diagnostics;
    const rejected = buildDiagnostics(Object.freeze([
      event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, sequence: 0, payload: { mode: 'ai-enabled' } }),
      event({ name: OBSERVABILITY_EVENT_NAMES.SAFETY_PREFLIGHT_REJECTED, sequence: 1, payload: { stage: 'preflight', disposition: 'reject', threatCount: 1, systemPrompt: 'hidden' }, severity: 'error' }),
      event({ name: OBSERVABILITY_EVENT_NAMES.SAFETY_POSTFLIGHT_REJECTED, sequence: 2, payload: { stage: 'postflight', disposition: 'reject', threatCount: 1 }, severity: 'error' }),
      event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_FAILED, sequence: 3, payload: { status: 'failed', code: 'SAFETY_REJECTED' }, severity: 'error' }),
    ])).diagnostics;
    const missing = withPatchedMetrics((metrics) => patchMetrics(metrics, { safety: Object.freeze({ ...metrics.safety, availability: 'unavailable', preflightExecuted: false, postflightExecuted: false }) })).diagnostics;
    const invalid = withPatchedMetrics((metrics) => patchMetrics(metrics, {
      validation: Object.freeze({ ...metrics.validation, valid: false, invalidCategories: Object.freeze([...metrics.validation.invalidCategories, 'safety' as MetricCategory]), errors: Object.freeze([...metrics.validation.errors, validationIssue(metrics, 'SAFETY_INVALID', 'safety')]) }),
      warnings: Object.freeze([...metrics.warnings, metricWarning(metrics, 'METRICS_SAFETY_DATA_INCOMPLETE', 'safety')]),
    })).diagnostics;

    assert.equal(hasRule(warning, 'DIAG_SAFETY_WARNINGS_PRESENT'), true);
    assert.equal(hasRule(warning, 'DIAG_SAFETY_REVIEW_REQUIRED'), true);
    assert.equal(hasRule(rejected, 'DIAG_SAFETY_REJECTED'), true);
    assert.equal(expectRule(rejected, 'DIAG_SAFETY_REJECTED').severity, 'critical');
    assert.equal(hasRule(missing, 'DIAG_SAFETY_UNAVAILABLE'), true);
    assert.equal(hasRule(invalid, 'DIAG_SAFETY_INVALID'), true);
    assertNoForbiddenOutput(rejected);
  });

  it('covers confidence diagnostics while keeping confidence independent', () => {
    const unavailable = withPatchedMetrics((metrics) => patchMetrics(metrics, { confidence: Object.freeze({ ...metrics.confidence, availability: 'unavailable', score: undefined, confidenceScore: undefined }) }), { policy: { includeInfo: true } }).diagnostics;
    const low = withPatchedMetrics((metrics) => patchMetrics(metrics, { confidence: Object.freeze({ ...metrics.confidence, score: 0.3, confidenceScore: 0.3 }) })).diagnostics;
    const critical = withPatchedMetrics((metrics) => patchMetrics(metrics, { confidence: Object.freeze({ ...metrics.confidence, score: 0.1, confidenceScore: 0.1 }) })).diagnostics;
    const adjusted = withPatchedMetrics((metrics) => patchMetrics(metrics, { confidence: Object.freeze({ ...metrics.confidence, overrideCount: 1, capApplied: true, floorApplied: true }) }), { policy: { includeInfo: true } }).diagnostics;
    const invalid = withPatchedMetrics((metrics) => patchMetrics(metrics, {
      validation: Object.freeze({ ...metrics.validation, valid: false, invalidCategories: Object.freeze([...metrics.validation.invalidCategories, 'confidence' as MetricCategory]), errors: Object.freeze([...metrics.validation.errors, validationIssue(metrics, 'CONFIDENCE_INVALID', 'confidence')]) }),
      warnings: Object.freeze([...metrics.warnings, metricWarning(metrics, 'METRICS_CONFIDENCE_INVALID', 'confidence')]),
    })).diagnostics;
    const skipped = buildDiagnostics(deterministicOnlyEvents(), { policy: { includeInfo: true } }).diagnostics;

    assert.equal(hasRule(unavailable, 'DIAG_CONFIDENCE_UNAVAILABLE'), true);
    assert.equal(expectRule(low, 'DIAG_CONFIDENCE_LOW').severity, 'warning');
    assert.equal(expectRule(critical, 'DIAG_CONFIDENCE_LOW').severity, 'critical');
    assert.equal(hasRule(adjusted, 'DIAG_CONFIDENCE_OVERRIDE_APPLIED'), true);
    assert.equal(hasRule(adjusted, 'DIAG_CONFIDENCE_CAPPED'), true);
    assert.equal(hasRule(adjusted, 'DIAG_CONFIDENCE_FLOOR_APPLIED'), true);
    assert.equal(hasRule(invalid, 'DIAG_CONFIDENCE_INVALID'), true);
    assert.equal(hasRule(skipped, 'DIAG_CONFIDENCE_STAGE_SKIPPED'), true);
    assert.equal(JSON.stringify(low).includes('deterministic confidence'), false);
  });

  it('covers retry diagnostics without executing or modifying retries', () => {
    const observed = withPatchedMetrics((metrics) => patchMetrics(metrics, { provider: Object.freeze({ ...metrics.provider, retryCount: 1 }), retry: Object.freeze({ ...metrics.retry, availability: 'available', retryCount: 1, totalRetryCount: 1, providerRetryCount: 1, providerRetries: 1, successfulRetryCount: 1, retrySuccess: true }) }), { policy: { includeInfo: true } }).diagnostics;
    const high = withPatchedMetrics((metrics) => patchMetrics(metrics, { retry: Object.freeze({ ...metrics.retry, availability: 'available', retryCount: 6, totalRetryCount: 6, providerRetryCount: 6, providerRetries: 6 }) })).diagnostics;
    const exhausted = withPatchedMetrics((metrics) => patchMetrics(metrics, { retry: Object.freeze({ ...metrics.retry, availability: 'available', retryCount: 2, totalRetryCount: 2, providerRetryCount: 2, failedRetryCount: 2, retryExhausted: true, retryFailure: true }) })).diagnostics;
    const parser = withPatchedMetrics((metrics) => patchMetrics(metrics, { retry: Object.freeze({ ...metrics.retry, availability: 'available', retryCount: 2, totalRetryCount: 2, parserRecoveryCount: 2, parserRecoveries: 2, successfulRetryCount: 2, retrySuccess: true }) }), { policy: { includeInfo: true } }).diagnostics;
    const inconsistent = withPatchedMetrics((metrics) => patchMetrics(metrics, { warnings: Object.freeze([...metrics.warnings, metricWarning(metrics, 'METRICS_RETRY_DATA_INCOMPLETE', 'retry'), metricWarning(metrics, 'METRICS_RETRY_DUPLICATE', 'retry')]) })).diagnostics;
    const invalid = withPatchedMetrics((metrics) => patchMetrics(metrics, { validation: Object.freeze({ ...metrics.validation, valid: false, invalidCategories: Object.freeze([...metrics.validation.invalidCategories, 'retry' as MetricCategory]), errors: Object.freeze([...metrics.validation.errors, validationIssue(metrics, 'RETRY_INVALID', 'retry')]) }) })).diagnostics;
    const before = buildDiagnostics(completeEvents()).metrics;
    const beforeJson = JSON.stringify(before);

    assert.equal(hasRule(observed, 'DIAG_PROVIDER_RETRIES'), true);
    assert.equal(hasRule(observed, 'DIAG_RETRY_RECOVERED'), true);
    assert.equal(expectRule(high, 'DIAG_RETRY_COUNT_HIGH').severity, 'error');
    assert.equal(hasRule(exhausted, 'DIAG_RETRY_EXHAUSTED'), true);
    assert.equal(hasRule(parser, 'DIAG_PARSER_RECOVERY_USED'), true);
    assert.equal(hasRule(parser, 'DIAG_PARSER_RECOVERY_REPEATED'), true);
    assert.equal(hasRule(inconsistent, 'DIAG_RETRY_INCONSISTENT'), true);
    assert.equal(hasRule(inconsistent, 'DIAG_RETRY_DUPLICATE'), true);
    assert.equal(hasRule(invalid, 'DIAG_RETRY_METRICS_INVALID'), true);
    assert.equal(JSON.stringify(before), beforeJson);
  });

  it('covers fallback diagnostics and keeps fallback advisory only', () => {
    const activated = buildDiagnostics(fallbackEvents(), { policy: { includeInfo: true } });
    const multiple = withPatchedMetrics((metrics) => patchMetrics(metrics, { fallback: Object.freeze({ ...metrics.fallback, activated: true, activationCount: 2, completedAfterFallback: true }) }), { policy: { includeInfo: true }, events: fallbackEvents() }).diagnostics;
    const failed = withPatchedMetrics((metrics) => patchMetrics(metrics, { fallback: Object.freeze({ ...metrics.fallback, activated: true, completedAfterFallback: false, terminalStatus: 'failed' }) }), { events: fallbackEvents() }).diagnostics;
    const timeout = withPatchedMetrics((metrics) => patchMetrics(metrics, { provider: Object.freeze({ ...metrics.provider, timedOut: true }), fallback: Object.freeze({ ...metrics.fallback, activated: true }) }), { events: fallbackEvents() }).diagnostics;
    const parser = withPatchedMetrics((metrics) => patchMetrics(metrics, { stages: Object.freeze(metrics.stages.map((stage) => stage.stageId === 'parse-response' ? Object.freeze({ ...stage, status: 'failed', failureCount: 1 }) : stage)), fallback: Object.freeze({ ...metrics.fallback, activated: true, failedStage: 'parse-response' }) }), { events: fallbackEvents() }).diagnostics;
    const safety = withPatchedMetrics((metrics) => patchMetrics(metrics, { safety: Object.freeze({ ...metrics.safety, rejected: true, rejectionCount: 1, highestDisposition: 'reject' }), fallback: Object.freeze({ ...metrics.fallback, activated: true }) }), { events: fallbackEvents() }).diagnostics;
    const inconsistent = withPatchedMetrics((metrics) => patchMetrics(metrics, { fallback: Object.freeze({ ...metrics.fallback, activated: true }), execution: Object.freeze({ ...metrics.execution, fallbackActivated: false }), warnings: Object.freeze([...metrics.warnings, metricWarning(metrics, 'METRICS_FALLBACK_INCONSISTENT', 'fallback')]) }), { events: fallbackEvents() }).diagnostics;
    const sourceMetricsJson = JSON.stringify(activated.metrics);

    assert.equal(hasRule(activated.diagnostics, 'DIAG_FALLBACK_ACTIVATED'), true);
    assert.equal(hasRule(activated.diagnostics, 'DIAG_FALLBACK_COMPLETED'), true);
    assert.equal(hasRule(multiple, 'DIAG_FALLBACK_MULTIPLE_ACTIVATIONS'), true);
    assert.equal(hasRule(failed, 'DIAG_FALLBACK_FAILED'), true);
    assert.equal(hasRule(timeout, 'DIAG_FALLBACK_AFTER_TIMEOUT'), true);
    assert.equal(hasRule(parser, 'DIAG_FALLBACK_AFTER_PARSER_FAILURE'), true);
    assert.equal(hasRule(safety, 'DIAG_FALLBACK_AFTER_SAFETY_REJECTION'), true);
    assert.equal(hasRule(inconsistent, 'DIAG_FALLBACK_INCONSISTENT'), true);
    assert.equal(hasRule(activated.diagnostics, 'DIAG_DEGRADED_EXECUTION'), true);
    assert.equal(JSON.stringify(activated.metrics), sourceMetricsJson);
  });

  it('covers cross-category diagnostics as correlation only', () => {
    const providerFallback = buildDiagnostics(fallbackEvents()).diagnostics;
    const retryFallback = withPatchedMetrics((metrics) => patchMetrics(metrics, { retry: Object.freeze({ ...metrics.retry, retryExhausted: true }), fallback: Object.freeze({ ...metrics.fallback, activated: true }) }), { events: fallbackEvents() }).diagnostics;
    const parserConfidence = withPatchedMetrics((metrics) => patchMetrics(metrics, { retry: Object.freeze({ ...metrics.retry, parserRecoveryCount: 1, parserRecoveries: 1 }), confidence: Object.freeze({ ...metrics.confidence, score: 0.3, confidenceScore: 0.3 }) })).diagnostics;
    const latencyToken = withPatchedMetrics((metrics) => patchMetrics(metrics, { provider: Object.freeze({ ...metrics.provider, latencyMs: 20_000 }), tokens: Object.freeze({ ...metrics.tokens, totalTokens: 20_000, calculatedTotal: 20_000 }) })).diagnostics;
    const safetyAfterProvider = withPatchedMetrics((metrics) => patchMetrics(metrics, { provider: Object.freeze({ ...metrics.provider, success: true }), safety: Object.freeze({ ...metrics.safety, rejected: true, rejectionCount: 1, highestDisposition: 'reject' }) })).diagnostics;
    const correlationDiagnostics = [
      expectRule(providerFallback, 'DIAG_PROVIDER_BOTTLENECK_WITH_FALLBACK'),
      expectRule(retryFallback, 'DIAG_RETRY_EXHAUSTION_WITH_FALLBACK'),
      expectRule(parserConfidence, 'DIAG_PARSER_RECOVERY_WITH_LOW_CONFIDENCE'),
      expectRule(latencyToken, 'DIAG_PROVIDER_LATENCY_WITH_TOKEN_USAGE'),
      expectRule(safetyAfterProvider, 'DIAG_PROVIDER_SUCCESS_WITH_SAFETY_REJECTION'),
    ];

    assert.equal(hasRule(providerFallback, 'DIAG_DEGRADED_EXECUTION'), true);
    assert.equal(correlationDiagnostics.every((diagnostic) => /correlat/iu.test(`${diagnostic.title} ${diagnostic.description} ${diagnostic.recommendations.map((item) => item.description).join(' ')}`)), true);
    assert.equal(correlationDiagnostics.some((diagnostic) => /caus|trigger/iu.test(`${diagnostic.title} ${diagnostic.description}`)), false);
  });

  it('covers data quality diagnostics, deduplication, evidence policy, validation failure, and partial snapshots', () => {
    const partial = withPatchedMetrics((metrics) => patchMetrics(metrics, { status: 'partial' })).diagnostics;
    const invalid = withPatchedMetrics((metrics) => patchMetrics(metrics, { validation: Object.freeze({ ...metrics.validation, valid: false, invalidCategories: Object.freeze([...metrics.validation.invalidCategories, 'provider' as MetricCategory]), errors: Object.freeze([...metrics.validation.errors, validationIssue(metrics, 'PROVIDER_INVALID', 'provider')]) }) })).diagnostics;
    const unavailable = withPatchedMetrics((metrics) => patchMetrics(metrics, { availability: Object.freeze({ ...metrics.availability, provider: 'unavailable' }) })).diagnostics;
    const omitted = withPatchedMetrics((metrics) => patchMetrics(metrics, { validation: Object.freeze({ ...metrics.validation, omittedCategories: Object.freeze([...metrics.validation.omittedCategories, 'token' as MetricCategory]) }) }), { policy: { includeInfo: true } }).diagnostics;
    const inconsistent = withPatchedMetrics((metrics) => patchMetrics(metrics, { sourceSummary: Object.freeze({ ...metrics.sourceSummary, eventSourceProvided: true, sourceEventCount: metrics.sourceSummary.timelineEventCount + 1 }) })).diagnostics;
    const noEvidence = withPatchedMetrics((metrics) => patchMetrics(metrics, { execution: Object.freeze({ ...metrics.execution, durationMs: 130_000 }) }), { policy: { includeEvidence: false } }).diagnostics;
    const duplicateRule: DiagnosticRule = {
      id: 'DIAG_DUPLICATE_TEST_RULE',
      version: '1.0',
      category: 'general',
      defaultSeverity: 'warning',
      requiredInputs: Object.freeze(['metrics'] as const),
      title: 'Duplicate test rule',
      description: 'Duplicate diagnostics are emitted for deduplication.',
      evaluate: () => Object.freeze([{ status: 'warning' as const, evidence: Object.freeze([{ label: 'Duplicate', value: true }]) }, { status: 'warning' as const, evidence: Object.freeze([{ label: 'Duplicate', value: true }]) }]),
    };
    const deduped = buildDiagnostics(completeEvents(), { rules: [duplicateRule] }).diagnostics;

    assert.equal(hasRule(partial, 'DIAG_METRICS_PARTIAL'), true);
    assert.equal(isPartial(partial), true);
    assert.equal(hasRule(invalid, 'DIAG_METRICS_INVALID'), true);
    assert.equal(hasRule(unavailable, 'DIAG_METRIC_CATEGORY_UNAVAILABLE'), true);
    assert.equal(hasRule(omitted, 'DIAG_METRIC_CATEGORY_OMITTED'), true);
    assert.equal(hasRule(inconsistent, 'DIAG_METRICS_SOURCE_INCONSISTENT'), true);
    assert.equal(expectRule(noEvidence, 'DIAG_SLOW_EXECUTION').evidence.length, 0);
    assert.equal(deduped.validation.duplicateCount, 1);
    assert.equal(deduped.validation.warnings.some((warning) => warning.code === 'DIAGNOSTICS_DUPLICATE_DIAGNOSTIC'), true);
  });

  it('validates inputs, malformed diagnostics, evidence, recommendations, and serialization safety', () => {
    const { timeline, metrics, diagnostics } = buildDiagnostics(fallbackEvents());
    const valid = expectRule(diagnostics, 'DIAG_PROVIDER_FAILED');
    const policy = resolveDiagnosticsPolicy({ invalidEvidenceMode: 'reject' });
    const invalidSeverity = { ...valid, id: 'bad-severity', diagnosticId: 'bad-severity', fingerprint: 'bad-severity', severity: 'fatal' as never };
    const invalidCategory = { ...valid, id: 'bad-category', diagnosticId: 'bad-category', fingerprint: 'bad-category', category: 'unknown' as DiagnosticCategory };
    const invalidEvidence = { ...valid, id: 'bad-evidence', diagnosticId: 'bad-evidence', fingerprint: 'bad-evidence', evidence: Object.freeze([{ label: 'apiKey', value: 'secret-value' }]) };
    const invalidRecommendation = { ...valid, id: 'bad-recommendation', diagnosticId: 'bad-recommendation', fingerprint: 'bad-recommendation', recommendations: Object.freeze([{ title: 'Missing fields' } as never]) };
    const duplicate = { ...valid };
    const validation = validateDiagnostics([valid, invalidSeverity, invalidCategory, invalidEvidence, invalidRecommendation, duplicate], policy);
    const otherMetrics = createMetricsService().buildFromEvents(completeEvents('other')).metrics;

    assert.equal(validateDiagnostics([valid], policy).valid, true);
    assert.throws(() => createDiagnosticsService().build(timeline, otherMetrics), (error: unknown) => error instanceof DiagnosticError && error.code === 'DIAGNOSTICS_EXECUTION_ID_MISMATCH');
    assert.throws(() => createDiagnosticsService().build({ timeline, metrics: patchMetrics(metrics, { status: 'partial' }), policy: { allowPartialMetrics: false } }), DiagnosticError);
    assert.equal(validation.valid, false);
    assert.equal(validation.errors.some((issue) => issue.code === 'DIAGNOSTICS_SEVERITY_INVALID'), true);
    assert.equal(validation.errors.some((issue) => issue.code === 'DIAGNOSTICS_CATEGORY_INVALID'), true);
    assert.equal(validation.errors.some((issue) => issue.code === 'DIAGNOSTICS_DUPLICATE_DIAGNOSTIC'), true);
    assert.equal(validation.errors.some((issue) => issue.code === 'DIAGNOSTICS_EVIDENCE_UNSAFE'), true);
    assert.equal(validation.errors.some((issue) => issue.code === 'DIAGNOSTICS_RECOMMENDATION_INVALID'), true);
    assert.equal(JSON.stringify(valid).includes('schemaVersion'), false);
  });

  it('exposes query API aliases without mutation or hidden recalculation', () => {
    const { diagnostics } = buildDiagnostics(fallbackEvents(), { policy: { includeInfo: true } });
    const all = getAllDiagnostics(diagnostics);
    const provider = expectRule(diagnostics, 'DIAG_PROVIDER_FAILED');
    const json = JSON.stringify(diagnostics);

    assert.equal(all.length, diagnostics.diagnostics.length);
    assert.equal(getByCategory(diagnostics, 'provider').length > 0, true);
    assert.equal(getBySeverity(diagnostics, 'error').length > 0, true);
    assert.equal(getByRuleId(diagnostics, 'DIAG_PROVIDER_FAILED')[0]?.diagnosticId, provider.diagnosticId);
    assert.equal(getByStage(diagnostics, 'execute-provider').length > 0, true);
    assert.equal(getByProvider(diagnostics, 'test-ai').length > 0, true);
    assert.equal(getDiagnosticsForProvider(diagnostics, 'test-ai').length, getByProvider(diagnostics, 'test-ai').length);
    assert.equal(getCriticalDiagnostics(diagnostics).length >= 0, true);
    assert.equal(getErrorDiagnostics(diagnostics).length > 0, true);
    assert.equal(getDiagnosticsByStatus(diagnostics, 'unhealthy').length > 0, true);
    assert.equal(getRecommendations(diagnostics).length > 0, true);
    assert.equal(getRecommendationsByPriority(diagnostics, 'high').length > 0, true);
    assert.equal(getEvidence(diagnostics).length > 0, true);
    assert.equal(hasErrorDiagnostics(diagnostics), true);
    assert.equal(hasWarningDiagnostics(diagnostics), true);
    assert.equal(isHealthy(buildDiagnostics(completeEvents()).diagnostics), true);
    assert.equal(isPartial(diagnostics), true);
    assert.throws(() => { (all as unknown as unknown[]).push({}); }, TypeError);
    assert.equal(JSON.stringify(diagnostics), json);
  });

  it('keeps timeline, metrics, policy, thresholds, registry, snapshot, diagnostics, evidence, and recommendations immutable', () => {
    const policy: Partial<DiagnosticsPolicy> = { thresholds: Object.freeze({ ...DEFAULT_DIAGNOSTICS_THRESHOLDS, slowExecutionWarningMs: 1000 }) };
    const policyJson = JSON.stringify(policy);
    const registry = createDiagnosticRuleRegistry();
    const registrySize = registry.list().length;
    const { timeline, metrics, diagnostics } = buildDiagnostics(fallbackEvents(), { policy });
    const timelineJson = JSON.stringify(timeline);
    const metricsJson = JSON.stringify(metrics);
    const diagnostic = expectRule(diagnostics, 'DIAG_PROVIDER_FAILED');

    assert.equal(JSON.stringify(timeline), timelineJson);
    assert.equal(JSON.stringify(metrics), metricsJson);
    assert.equal(JSON.stringify(policy), policyJson);
    assert.equal(registry.list().length, registrySize);
    assert.throws(() => { (diagnostics.diagnostics as unknown as unknown[]).push({}); }, TypeError);
    assert.throws(() => { (diagnostic as unknown as { title: string }).title = 'mutated'; }, TypeError);
    assert.throws(() => { (diagnostic.evidence as unknown as unknown[]).push({}); }, TypeError);
    assert.throws(() => { (diagnostic.recommendations as unknown as unknown[]).push({}); }, TypeError);
  });

  it('sanitizes security-sensitive content from metadata, custom evidence, and custom recommendations', () => {
    const unsafeRule: DiagnosticRule = {
      id: 'DIAG_UNSAFE_TEST_RULE',
      version: '1.0',
      category: 'general',
      defaultSeverity: 'warning',
      requiredInputs: Object.freeze(['metrics'] as const),
      title: 'Unsafe test rule',
      description: 'Unsafe custom rule output is sanitized.',
      evaluate: () => ({
        status: 'warning',
        evidence: Object.freeze([{ label: 'apiKey', value: 'secret-value' }, { label: 'Safe value', value: true }]),
        recommendations: Object.freeze([{ code: 'UNSAFE_ACTION', title: 'Unsafe', description: 'rawPrompt secret-value', priority: 'high', category: 'general', relatedRuleId: 'DIAG_UNSAFE_TEST_RULE' }, { code: 'SAFE_ACTION', title: 'Safe', description: 'Review safe value.', priority: 'medium', category: 'general', relatedRuleId: 'DIAG_UNSAFE_TEST_RULE' }]),
        metadata: { authorization: 'Bearer secret-value', safe: true, nested: { password: 'secret-value', safeNested: true } },
      }),
    };
    const diagnostics = buildDiagnostics(completeEvents(), {
      rules: [unsafeRule],
      metadata: { apiKey: 'secret-value', rawPrompt: 'hidden', developerPrompt: 'hidden', systemPrompt: 'hidden', cookie: 'cookie-value', sdkObject: { unsafeContent: 'hidden' }, safe: 'yes' },
    }).diagnostics;
    const unsafe = expectRule(diagnostics, 'DIAG_UNSAFE_TEST_RULE');

    assert.equal(unsafe.evidence.some((item) => item.label === 'apiKey'), false);
    assert.equal(unsafe.recommendations.some((item) => item.code === 'UNSAFE_ACTION'), false);
    assert.equal(diagnostics.metadata.safe, 'yes');
    assertNoForbiddenOutput(diagnostics);
  });

  it('serializes deterministically without circular references, source internals, or mutable objects', () => {
    const left = buildDiagnostics(fallbackEvents(), { policy: { includeInfo: true } }).diagnostics;
    const right = buildDiagnostics(fallbackEvents(), { policy: { includeInfo: true } }).diagnostics;
    const serialized = JSON.stringify(left);
    const parsed = JSON.parse(serialized) as Record<string, unknown>;

    assert.equal(serialized, JSON.stringify(right));
    assert.equal(parsed.schemaVersion, '1.0');
    assert.equal(serialized.includes('evt_fallback_'), false);
    assert.equal(serialized.includes('executionSpan'), false);
    assert.equal(serialized.includes('sourceSummary'), false);
    assert.equal(serialized.includes('rawCause'), false);
    assert.equal(serialized.includes('hidden provider response'), false);
    assert.throws(() => { (left.summary.byCategory as Record<string, number>).provider = 99; }, TypeError);
  });

  it('is deterministic and execution-local across repeated and concurrent builds', async () => {
    const policy: Partial<DiagnosticsPolicy> = { includeInfo: true, thresholds: { ...DEFAULT_DIAGNOSTICS_THRESHOLDS, slowExecutionWarningMs: 1000 } };
    const left = buildDiagnostics(fallbackEvents(), { policy }).diagnostics;
    const repeated = buildDiagnostics(fallbackEvents(), { policy }).diagnostics;
    const runs = await Promise.all(Array.from({ length: 8 }, (_unused, index) => Promise.resolve(buildDiagnostics(fallbackEvents(`parallel_${index}`), { policy }).diagnostics)));

    assert.equal(JSON.stringify(left), JSON.stringify(repeated));
    assert.deepEqual(left.diagnostics.map((item) => item.ruleId), repeated.diagnostics.map((item) => item.ruleId));
    assert.deepEqual(left.summary, repeated.summary);
    assert.deepEqual(left.warnings, repeated.warnings);
    assert.equal(new Set(runs.map((item) => item.executionId)).size, runs.length);
    assert.equal(runs.every((snapshot, index) => snapshot.executionId === `parallel_${index}`), true);
    assert.equal(runs.every((snapshot) => new Set(snapshot.diagnostics.map((item) => item.fingerprint)).size === snapshot.diagnostics.length), true);
    assert.equal(runs.every((snapshot) => snapshot.validation.failedRules.length === 0), true);
  });

  it('keeps adjacent AI modules compatible without provider, network, or cloud dependencies', () => {
    const { timeline, metrics, diagnostics } = buildDiagnostics(completeEvents());

    assert.equal(OBSERVABILITY_EVENT_NAMES.PROVIDER_COMPLETED, 'ai.provider.completed');
    assert.equal(timeline.status, 'completed');
    assert.equal(metrics.status, 'complete');
    assert.equal(diagnostics.status, 'healthy');
    assert.equal(typeof createAiProviderRegistry, 'function');
    assert.equal(typeof createResponseParser, 'function');
    assert.equal(typeof createSafetyEngine, 'function');
    assert.equal(typeof createAiConfidenceEngine, 'function');
    assert.equal(createAiProviderRegistry().list().length >= 0, true);
  });

  it('keeps diagnostics architecture free of forbidden dependencies and circular imports', () => {
    const diagnosticsDir = join(process.cwd(), 'src/ai/observability/diagnostics');
    const files = readdirSync(diagnosticsDir).filter((file) => file.endsWith('.ts'));
    const combined = files.map((file) => readFileSync(join(diagnosticsDir, file), 'utf8')).join('\n');

    assert.equal(/from ['"](?:openai|@?anthropic|ollama|\.\.\/\.\.\/provider|\.\.\/\.\.\/\.\.\/cli)/u.test(combined), false);
    assert.equal(/EventBus|ProviderRegistry|Prometheus|OpenTelemetry|Grafana|ExecutionReport/u.test(combined), false);
    assert.equal(/from ['"][^'"]*(execution-report|exporter|streaming|session|architecture\/)/iu.test(combined), false);
    assert.equal(/diagnostic-rule-registry\.js['"];\nimport \{ DEFAULT_DIAGNOSTIC_RULES/u.test(combined), false);
  });
});
