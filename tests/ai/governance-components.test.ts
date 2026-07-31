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
  DEFAULT_GOVERNANCE_POLICY,
  DEFAULT_GOVERNANCE_POLICY_REGISTRY,
  ENTERPRISE_GOVERNANCE_POLICY_ID,
  GOVERNANCE_COMPLIANCE_ORDER,
  GOVERNANCE_GATE_ORDER,
  GOVERNANCE_RISK_ORDER,
  STRICT_GOVERNANCE_POLICY_ID,
  bindGovernanceEvidence,
  buildGovernanceSnapshot,
  checkGovernanceCompliance,
  createGovernancePolicyRegistry,
  decisionFromCompliance,
  decisionFromRisk,
  deduplicateGovernanceEvidence,
  evaluateApprovalGate,
  evaluateGovernance,
  evaluateGovernanceRisk,
  evaluateQualityGates,
  governanceRiskOrderOf,
  governanceQueryApi,
  resolveGovernancePolicy,
  validateGovernanceSecurity,
  validateGovernanceSerialization,
  type GovernancePolicy,
  type GovernanceSnapshot,
  type QualityGateResult,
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
  source: 'governance-component-test',
  severity: details.severity ?? 'info',
  payload: Object.freeze(details.payload ?? {}),
  metadata: Object.freeze({ traceLabel: 'safe-governance-component-test' }),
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
  const events = completeEvents();
  const timeline = createTimelineService().build(events, { createdAt }).timeline;
  const metrics = createMetricsService().build(timeline, { events, createdAt }).metrics;
  const diagnostics = createDiagnosticsService({ clock: { now: () => new Date(createdAt) } }).build({ timeline, metrics, createdAt }).diagnostics;
  const report = createExecutionReportService({ clock: { now: () => new Date(createdAt) } }).build({
    timeline,
    metrics,
    diagnostics,
    title: 'Governance component source report',
    executionLabel: 'safe-label',
  }).report;
  return { timeline, metrics, diagnostics, report, registry: DEFAULT_GOVERNANCE_POLICY_REGISTRY };
};

const policyWith = (id: string, overrides: Partial<GovernancePolicy>): GovernancePolicy => Object.freeze({
  ...DEFAULT_GOVERNANCE_POLICY,
  id,
  name: id,
  metadata: Object.freeze({ level: id }),
  ...overrides,
});

describe('AI governance component audit coverage', () => {
  it('resolves built-in, explicit, disabled, profile, and lexicographic policy selection deterministically', () => {
    assert.deepEqual(DEFAULT_GOVERNANCE_POLICY_REGISTRY.policies.map((policy) => policy.id), [
      ENTERPRISE_GOVERNANCE_POLICY_ID,
      DEFAULT_GOVERNANCE_POLICY.id,
      STRICT_GOVERNANCE_POLICY_ID,
    ]);

    const explicit = resolveGovernancePolicy({ registry: DEFAULT_GOVERNANCE_POLICY_REGISTRY, explicitPolicyId: STRICT_GOVERNANCE_POLICY_ID });
    assert.equal(explicit.policy?.policyId, STRICT_GOVERNANCE_POLICY_ID);

    const disabledRegistry = Object.freeze({
      ...DEFAULT_GOVERNANCE_POLICY_REGISTRY,
      disabledPolicyIds: Object.freeze([STRICT_GOVERNANCE_POLICY_ID]),
    });
    const disabled = resolveGovernancePolicy({ registry: disabledRegistry, explicitPolicyId: STRICT_GOVERNANCE_POLICY_ID });
    assert.equal(disabled.policy, undefined);

    const zPolicy = policyWith('z-policy', { appliesTo: Object.freeze([Object.freeze({ executionType: 'audit' })]) });
    const aPolicy = policyWith('a-policy', { appliesTo: Object.freeze([Object.freeze({ executionType: 'audit' })]) });
    const registry = createGovernancePolicyRegistry([zPolicy, aPolicy], zPolicy.id);
    assert.equal(resolveGovernancePolicy({ registry, executionType: 'audit' }).policy?.policyId, aPolicy.id);
    assert.equal(resolveGovernancePolicy({ registry: DEFAULT_GOVERNANCE_POLICY_REGISTRY, profile: 'enterprise' }).policy?.policyId, ENTERPRISE_GOVERNANCE_POLICY_ID);
  });

  it('runs every quality gate in the static order and respects disabled gates without mutating inputs', () => {
    const input = buildGovernanceInput();
    const before = JSON.stringify(input);
    const resolved = resolveGovernancePolicy({ registry: input.registry });
    assert.ok(resolved.policy);

    const gates = evaluateQualityGates({ ...input, policy: resolved.policy, sourcePolicy: resolved.sourcePolicy }).gateResults;
    assert.deepEqual(gates.map((gate) => gate.gateId), GOVERNANCE_GATE_ORDER);
    assert.equal(gates.every((gate) => Object.isFrozen(gate) && JSON.stringify(gate).includes('safe')), true);
    assert.equal(JSON.stringify(input), before);

    const policy = policyWith('disabled-retry-policy', {
      qualityGates: Object.freeze(DEFAULT_GOVERNANCE_POLICY.qualityGates.map((gate) => gate.gateId === 'retry' ? Object.freeze({ ...gate, enabled: false }) : gate)),
    });
    const disabledResolved = resolveGovernancePolicy({ registry: createGovernancePolicyRegistry([policy], policy.id) });
    assert.ok(disabledResolved.policy);
    const disabledGates = evaluateQualityGates({ ...input, policy: disabledResolved.policy, sourcePolicy: disabledResolved.sourcePolicy }).gateResults;
    assert.equal(disabledGates.find((gate) => gate.gateId === 'retry')?.status, 'skipped');
  });

  it('evaluates risk, compliance, approval, evidence, and downstream usage deterministically', () => {
    const result = evaluateGovernance(buildGovernanceInput());
    const snapshot = result.snapshot as GovernanceSnapshot;
    const resolvedPolicy = resolveGovernancePolicy({ registry: DEFAULT_GOVERNANCE_POLICY_REGISTRY }).policy as NonNullable<ReturnType<typeof resolveGovernancePolicy>['policy']>;
    const riskEvaluation = evaluateGovernanceRisk({ gateResults: snapshot.qualityGates, policy: resolvedPolicy });
    const complianceEvaluation = checkGovernanceCompliance({ policy: resolvedPolicy, gateResults: snapshot.qualityGates, risks: riskEvaluation.risks, evidence: riskEvaluation.evidence });

    assert.equal(GOVERNANCE_RISK_ORDER.every((category) => Number.isInteger(governanceRiskOrderOf(category))), true);
    assert.deepEqual(
      riskEvaluation.risks.map((risk) => governanceRiskOrderOf(risk.category)),
      [...riskEvaluation.risks.map((risk) => governanceRiskOrderOf(risk.category))].sort((left, right) => left - right),
    );
    assert.deepEqual(complianceEvaluation.findings.map((finding) => finding.ruleId), GOVERNANCE_COMPLIANCE_ORDER);
    assert.equal(decisionFromRisk(riskEvaluation.risks), 'allow');
    assert.equal(decisionFromCompliance(complianceEvaluation.findings), 'allow');
    assert.equal(snapshot.approval.status, 'approved');
    assert.equal(snapshot.downstreamUsage.usageLevel, 'full');

    const blockedGate = Object.freeze({ ...snapshot.qualityGates[0], status: 'blocked', severity: 'critical' } as QualityGateResult);
    const blockedRisks = evaluateGovernanceRisk({ gateResults: [blockedGate], policy: resolveGovernancePolicy({ registry: DEFAULT_GOVERNANCE_POLICY_REGISTRY }).policy as NonNullable<ReturnType<typeof resolveGovernancePolicy>['policy']> }).risks;
    const blockedCompliance = checkGovernanceCompliance({ policy: resolveGovernancePolicy({ registry: DEFAULT_GOVERNANCE_POLICY_REGISTRY }).policy as NonNullable<ReturnType<typeof resolveGovernancePolicy>['policy']>, gateResults: [blockedGate], risks: blockedRisks });
    const approval = evaluateApprovalGate({ gateResults: [blockedGate], risks: blockedRisks, compliance: blockedCompliance.findings, policy: resolveGovernancePolicy({ registry: DEFAULT_GOVERNANCE_POLICY_REGISTRY }).policy as NonNullable<ReturnType<typeof resolveGovernancePolicy>['policy']>, evidence: blockedRisks.flatMap((risk) => risk.evidence), warnings: [], errors: [] });
    assert.equal(approval.decision, 'block');
    assert.equal(approval.approval.approved, false);

    const evidence = bindGovernanceEvidence([
      { source: 'metrics', ref: 'metrics.safety', label: 'safe_metric', value: true },
      { source: 'metrics', ref: 'metrics.safety', label: 'safe_metric', value: true },
      { source: 'policy', ref: 'policy.version', label: 'policy_version', value: '1.0' },
      { source: 'validator', ref: 'raw.prompt', label: 'unsafe_raw_prompt', value: 'secret' },
    ]);
    assert.equal(evidence.length, 2);
    assert.equal(evidence.every((item) => item.safe), true);
    assert.equal(deduplicateGovernanceEvidence(evidence).length, 2);
  });

  it('keeps snapshots, query results, security validation, and serialization boundaries safe', () => {
    const input = buildGovernanceInput();
    const before = JSON.stringify(input);
    const first = evaluateGovernance(input).snapshot as GovernanceSnapshot;
    const second = evaluateGovernance(input).snapshot as GovernanceSnapshot;
    const serialized = JSON.stringify(first);

    assert.equal(serialized, JSON.stringify(second));
    assert.equal(JSON.stringify(input), before);
    assert.equal(Object.isFrozen(first), true);
    assert.equal(Object.isFrozen(first.qualityGates), true);
    assert.equal(Object.isFrozen(first.approval), true);
    assert.equal(Object.isFrozen(first.downstreamUsage), true);
    assert.equal(validateGovernanceSerialization(first).valid, true);
    assert.equal(validateGovernanceSecurity(first).valid, true);
    assert.equal(validateGovernanceSecurity({ metadata: { rawPrompt: 'do not expose', authorization: 'Bearer token' } }).valid, false);
    assert.equal(validateGovernanceSerialization({ value: new Map<string, string>() }).valid, false);

    const circular: Record<string, unknown> = {};
    circular.self = circular;
    assert.equal(validateGovernanceSerialization(circular).valid, false);
    assert.equal(/secret|authorization|chain of thought|raw prompt|raw response/iu.test(serialized), false);

    const gateOrder = first.qualityGates.map((gate) => gate.gateId);
    governanceQueryApi.getFailedGates(first);
    governanceQueryApi.getWarningGates(first);
    governanceQueryApi.getBlockedGates(first);
    assert.deepEqual(first.qualityGates.map((gate) => gate.gateId), gateOrder);

    const rebuilt = buildGovernanceSnapshot({
      executionId: first.executionId,
      policy: resolveGovernancePolicy({ registry: DEFAULT_GOVERNANCE_POLICY_REGISTRY }).policy as NonNullable<ReturnType<typeof resolveGovernancePolicy>['policy']>,
      status: first.status,
      qualityGates: first.qualityGates,
      findings: first.findings,
      risks: first.risks,
      compliance: first.compliance,
      approval: first.approval,
      evidence: first.evidence,
      warnings: first.warnings,
      errors: first.errors,
      metadata: first.metadata,
    });
    assert.equal(validateGovernanceSerialization(rebuilt).valid, true);
  });
});
