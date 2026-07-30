import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  OBSERVABILITY_EVENT_NAMES,
  createDiagnosticsService,
  createExecutionReportService,
  createMetricsService,
  createTimelineService,
  type EventPayload,
  type ObservabilityEvent,
  type ObservabilityEventCategory,
  type ObservabilityEventName,
} from '../../src/ai/index.js';
import {
  DEFAULT_GOVERNANCE_POLICY_REGISTRY,
  createGovernanceService,
  evaluateGovernance,
  governanceQueryApi,
  validateGovernanceSecurity,
  type GovernanceSnapshot,
} from '../../src/ai/governance/index.js';

const createdAt = '2026-07-29T10:00:00.000Z';

const timestamp = (sequence: number): string => new Date(Date.UTC(2026, 6, 29, 9, 0, sequence)).toISOString();

const categoryForName = (name: ObservabilityEventName): ObservabilityEventCategory => {
  if (name.includes('.execution.')) return name.endsWith('fallback_activated') ? 'fallback' : 'execution';
  if (name.includes('.stage.')) return 'stage';
  if (name.includes('.provider.')) return 'provider';
  if (name.includes('.parser.')) return 'parser';
  if (name.includes('.safety.')) return 'safety';
  if (name.includes('.confidence.')) return 'confidence';
  return 'system';
};

const event = (details: {
  readonly name: ObservabilityEventName;
  readonly sequence: number;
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
  timestamp: timestamp(details.sequence),
  source: 'governance-test',
  severity: details.severity ?? 'info',
  payload: Object.freeze(details.payload ?? {}),
  metadata: Object.freeze({ traceLabel: 'safe-governance-test' }),
});

const stage = (name: ObservabilityEventName, sequence: number, stageId: string, payload: EventPayload = {}, executionId = 'exec'): ObservabilityEvent =>
  event({ name, sequence, executionId, payload: { stage: stageId, ...payload } });

const completeEvents = (executionId = 'exec'): readonly ObservabilityEvent[] => Object.freeze([
  event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, sequence: 0, executionId, payload: { mode: 'ai-enabled' } }),
  stage(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, 1, 'validate-input', {}, executionId),
  stage(OBSERVABILITY_EVENT_NAMES.STAGE_COMPLETED, 2, 'validate-input', { status: 'completed', durationMs: 1000, warningCount: 0 }, executionId),
  stage(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, 3, 'execute-provider', {}, executionId),
  event({ name: OBSERVABILITY_EVENT_NAMES.PROVIDER_RESOLVED, sequence: 4, executionId, payload: { providerId: 'test-ai' } }),
  event({ name: OBSERVABILITY_EVENT_NAMES.PROVIDER_COMPLETED, sequence: 5, executionId, payload: { providerId: 'test-ai', modelId: 'fake-model', durationMs: 3000, inputTokens: 5, outputTokens: 7, totalTokens: 12, retryCount: 0, success: true } }),
  stage(OBSERVABILITY_EVENT_NAMES.STAGE_COMPLETED, 6, 'execute-provider', { status: 'completed', durationMs: 3000, warningCount: 0 }, executionId),
  event({ name: OBSERVABILITY_EVENT_NAMES.SAFETY_POSTFLIGHT_COMPLETED, sequence: 7, executionId, payload: { stage: 'postflight', disposition: 'allow', passed: true, score: 1, threatCount: 0 } }),
  event({ name: OBSERVABILITY_EVENT_NAMES.CONFIDENCE_COMPLETED, sequence: 8, executionId, payload: { overallScore: 0.86, overallLabel: 'high', factorCount: 4, overrideCount: 0, capApplied: false, explanationAvailable: true } }),
  event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_COMPLETED, sequence: 9, executionId, payload: { status: 'completed', durationMs: 9000, warningCount: 0, issueCount: 0 } }),
]);

const buildGovernanceInput = () => {
  const timeline = createTimelineService().build(completeEvents(), { createdAt }).timeline;
  const metrics = createMetricsService().build(timeline, { events: completeEvents(), createdAt }).metrics;
  const diagnostics = createDiagnosticsService({ clock: { now: () => new Date(createdAt) } }).build({ timeline, metrics, createdAt }).diagnostics;
  const report = createExecutionReportService({ clock: { now: () => new Date(createdAt) } }).build({
    timeline,
    metrics,
    diagnostics,
    title: 'Governance source report',
    executionLabel: 'safe-label',
  }).report;
  return { timeline, metrics, diagnostics, report, registry: DEFAULT_GOVERNANCE_POLICY_REGISTRY };
};

describe('AI governance engine', () => {
  it('produces a deterministic immutable GovernanceSnapshot from completed observability artifacts', () => {
    const input = buildGovernanceInput();
    const before = JSON.stringify(input);
    const first = evaluateGovernance(input);
    const second = evaluateGovernance(input);

    assert.equal(first.status, 'completed');
    assert.ok(first.snapshot);
    assert.equal(first.snapshot.executionId, 'exec');
    assert.equal(first.snapshot.schemaVersion, '1.0');
    assert.equal(first.snapshot.decision, 'allow');
    assert.equal(first.snapshot.status, 'passed');
    assert.equal(first.snapshot.downstreamUsage.allowed, true);
    assert.equal(first.snapshot.downstreamUsage.usageLevel, 'full');
    assert.deepEqual(first.snapshot.qualityGates.map((gate) => gate.gateId), second.snapshot?.qualityGates.map((gate) => gate.gateId));
    assert.equal(JSON.stringify(first.snapshot), JSON.stringify(second.snapshot));
    assert.equal(JSON.stringify(input), before);
    assert.equal(Object.isFrozen(first.snapshot), true);
    assert.throws(() => { (first.snapshot?.qualityGates as unknown as unknown[]).push({}); }, TypeError);
  });

  it('exposes a read-only query API without reordering snapshot data', () => {
    const result = createGovernanceService().evaluate(buildGovernanceInput());
    const snapshot = result.snapshot as GovernanceSnapshot;
    const gateOrder = snapshot.qualityGates.map((gate) => gate.gateId);

    assert.equal(governanceQueryApi.getStatus(snapshot), 'passed');
    assert.equal(governanceQueryApi.getDecision(snapshot), 'allow');
    assert.equal(governanceQueryApi.getFailedGates(snapshot).length, 0);
    assert.equal(governanceQueryApi.getBlockedGates(snapshot).length, 0);
    assert.equal(governanceQueryApi.getApprovalResult(snapshot).approved, true);
    assert.equal(governanceQueryApi.getDownstreamUsageReadiness(snapshot).usageLevel, 'full');
    assert.equal(governanceQueryApi.getSummary(snapshot).totalGates, snapshot.qualityGates.length);
    assert.deepEqual(snapshot.qualityGates.map((gate) => gate.gateId), gateOrder);
  });

  it('returns serializable errors for missing policy instead of evaluating', () => {
    const { timeline, metrics, diagnostics, report } = buildGovernanceInput();
    const result = evaluateGovernance({ timeline, metrics, diagnostics, report });

    assert.equal(result.status, 'not_evaluated');
    assert.equal(result.snapshot, undefined);
    assert.equal(result.errors.some((error) => error.code === 'GOVERNANCE_INPUT_POLICY_MISSING'), true);
    assert.doesNotThrow(() => JSON.stringify(result.errors));
  });

  it('keeps block as a governance label only', () => {
    const input = buildGovernanceInput();
    const metrics = Object.freeze({
      ...input.metrics,
      safety: Object.freeze({ ...input.metrics.safety, rejected: true, rejectionCount: 1 }),
    });
    const result = evaluateGovernance({ ...input, metrics });

    assert.ok(result.snapshot);
    assert.equal(result.snapshot.decision, 'block');
    assert.equal(result.snapshot.status, 'blocked');
    assert.equal(result.snapshot.downstreamUsage.allowed, false);
    assert.equal(result.snapshot.downstreamUsage.usageLevel, 'not_allowed');
    assert.equal(result.snapshot.approval.reason.includes('critical'), true);
  });

  it('validates security and serialization boundaries', () => {
    const result = evaluateGovernance(buildGovernanceInput());
    const snapshot = result.snapshot as GovernanceSnapshot;
    const serialized = JSON.stringify(snapshot);

    assert.equal(serialized.includes('secret'), false);
    assert.equal(serialized.includes('authorization'), false);
    assert.equal(serialized.includes('chain of thought'), false);
    assert.equal(validateGovernanceSecurity({ metadata: { rawPrompt: 'do not expose' } }).valid, false);
    assert.doesNotThrow(() => JSON.stringify(snapshot));
  });
});
