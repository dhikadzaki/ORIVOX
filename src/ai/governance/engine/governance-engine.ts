import type { DiagnosticsSnapshot } from '../../observability/diagnostics/index.js';
import type { MetricsSnapshot } from '../../observability/metrics/index.js';
import type { ExecutionReport } from '../../observability/reports/index.js';
import type { TimelineSnapshot } from '../../observability/timeline/index.js';
import { evaluateApprovalGate } from '../approval/index.js';
import { checkGovernanceCompliance } from '../compliance/index.js';
import { deduplicateGovernanceEvidence } from '../evidence/index.js';
import { evaluateQualityGates } from './quality-gate-engine.js';
import { DEFAULT_GOVERNANCE_POLICY_REGISTRY, createGovernancePolicyRegistry, resolveGovernancePolicy } from '../policies/index.js';
import { evaluateGovernanceRisk } from '../risk/index.js';
import { validateGovernanceInput, validateGovernanceOutput } from '../validation/index.js';
import type { GovernanceError, GovernanceMetadata, GovernancePolicy, GovernancePolicyRegistry, GovernanceProfile, GovernanceSnapshot, GovernanceWarning } from '../models/index.js';
import { buildGovernanceSnapshot } from './governance-snapshot-builder.js';

export type GovernanceEngineInput = Readonly<{
  timeline?: TimelineSnapshot;
  metrics?: MetricsSnapshot;
  diagnostics?: DiagnosticsSnapshot;
  report?: ExecutionReport;
  policy?: GovernancePolicy;
  registry?: GovernancePolicyRegistry;
  explicitPolicyId?: string;
  executionType?: string;
  architectureMode?: string;
  profile?: GovernanceProfile;
  metadata?: GovernanceMetadata;
}>;

export type GovernanceEngineStatus = 'completed' | 'completed_with_warnings' | 'failed' | 'not_evaluated';

export type GovernanceEngineResult = Readonly<{
  snapshot?: GovernanceSnapshot;
  warnings: readonly GovernanceWarning[];
  errors: readonly GovernanceError[];
  status: GovernanceEngineStatus;
}>;

export type GovernanceEngine = Readonly<{
  evaluate: (input: GovernanceEngineInput) => GovernanceEngineResult;
}>;

const executionIdFromInput = (input: GovernanceEngineInput): string | undefined =>
  input.timeline?.executionId ?? input.metrics?.executionId ?? input.diagnostics?.executionId ?? input.report?.executionId;

const registryFromInput = (input: GovernanceEngineInput): GovernancePolicyRegistry => {
  if (input.registry !== undefined) return input.registry;
  if (input.policy !== undefined) return createGovernancePolicyRegistry([input.policy], input.policy.id);
  return DEFAULT_GOVERNANCE_POLICY_REGISTRY;
};

export const evaluateGovernance = (input: GovernanceEngineInput): GovernanceEngineResult => {
  const inputValidation = validateGovernanceInput(input);
  const warnings: GovernanceWarning[] = [...inputValidation.warnings];
  const errors: GovernanceError[] = [...inputValidation.errors];
  if (!inputValidation.valid) {
    return Object.freeze({ warnings: Object.freeze(warnings), errors: Object.freeze(errors), status: 'not_evaluated' });
  }
  const registry = registryFromInput(input);
  const resolution = resolveGovernancePolicy({ registry, explicitPolicyId: input.explicitPolicyId, executionType: input.executionType, architectureMode: input.architectureMode, profile: input.profile });
  warnings.push(...resolution.warnings);
  errors.push(...resolution.errors);
  if (resolution.policy === undefined) {
    return Object.freeze({ warnings: Object.freeze(warnings), errors: Object.freeze(errors), status: 'failed' });
  }
  const gateEvaluation = evaluateQualityGates({ timeline: input.timeline, metrics: input.metrics, diagnostics: input.diagnostics, report: input.report, policy: resolution.policy, sourcePolicy: resolution.sourcePolicy });
  warnings.push(...gateEvaluation.warnings);
  errors.push(...gateEvaluation.errors);
  const riskEvaluation = evaluateGovernanceRisk({ gateResults: gateEvaluation.gateResults, policy: resolution.policy });
  warnings.push(...riskEvaluation.warnings);
  errors.push(...riskEvaluation.errors);
  const compliance = checkGovernanceCompliance({ policy: resolution.policy, gateResults: gateEvaluation.gateResults, risks: riskEvaluation.risks, evidence: riskEvaluation.evidence });
  warnings.push(...compliance.warnings);
  errors.push(...compliance.errors);
  const evidence = deduplicateGovernanceEvidence([...riskEvaluation.evidence, ...compliance.evidence]);
  const approval = evaluateApprovalGate({ gateResults: gateEvaluation.gateResults, risks: riskEvaluation.risks, compliance: compliance.findings, policy: resolution.policy, evidence, warnings, errors });
  const executionId = executionIdFromInput(input);
  if (executionId === undefined) {
    return Object.freeze({ warnings: Object.freeze(warnings), errors: Object.freeze(errors), status: 'not_evaluated' });
  }
  const snapshot = buildGovernanceSnapshot({ executionId, policy: resolution.policy, status: approval.status, qualityGates: gateEvaluation.gateResults, findings: Object.freeze([]), risks: riskEvaluation.risks, compliance: compliance.findings, approval: approval.approval, evidence, warnings, errors, metadata: inputValidation.safeMetadata });
  const outputValidation = validateGovernanceOutput(snapshot);
  warnings.push(...outputValidation.warnings);
  errors.push(...outputValidation.errors);
  if (!outputValidation.valid) {
    return Object.freeze({ snapshot, warnings: Object.freeze(warnings), errors: Object.freeze(errors), status: 'failed' });
  }
  return Object.freeze({ snapshot, warnings: Object.freeze(warnings), errors: Object.freeze(errors), status: warnings.length > 0 ? 'completed_with_warnings' : 'completed' });
};

export const createGovernanceEngine = (): GovernanceEngine => Object.freeze({
  evaluate: evaluateGovernance,
});
