import type { GovernanceDecision, GovernanceEvidence, GovernanceStatus, QualityGateResult } from '../models/index.js';
import { getBlockedGates, getFailedRequiredGates, getWarningGates } from './gate-aggregation.js';

export type GovernanceDecisionMatrixResult = Readonly<{
  decision: GovernanceDecision;
  status: GovernanceStatus;
  reason: string;
  evidence: readonly GovernanceEvidence[];
}>;

const evidenceFromGates = (gates: readonly QualityGateResult[]): readonly GovernanceEvidence[] =>
  Object.freeze(gates.flatMap((gate) => gate.evidence));

const result = (
  decision: GovernanceDecision,
  status: GovernanceStatus,
  reason: string,
  evidence: readonly GovernanceEvidence[],
): GovernanceDecisionMatrixResult => Object.freeze({
  decision,
  status,
  reason,
  evidence: Object.freeze([...evidence]),
});

export const decideGovernanceFromGates = (gateResults: readonly QualityGateResult[]): GovernanceDecisionMatrixResult => {
  const blocked = getBlockedGates(gateResults);
  const evidenceGate = gateResults.find((gate) => gate.gateId === 'evidence_completeness');
  const failedRequired = getFailedRequiredGates(gateResults);
  const warnings = getWarningGates(gateResults);
  const applicable = gateResults.filter((gate) => gate.status !== 'not_applicable' && gate.status !== 'skipped');
  // block is only a governance decision label; this function never controls runtime execution.
  if (blocked.length > 0) return result('block', 'blocked', 'A block-level governance gate is present.', evidenceFromGates(blocked));
  if (evidenceGate?.status === 'fail' || evidenceGate?.status === 'warn') return result('send_to_review', 'needs_review', 'Governance evidence is insufficient or ambiguous.', evidenceGate.evidence);
  if (failedRequired.length > 0) return result('reject', 'failed', 'One or more required governance gates failed.', evidenceFromGates(failedRequired));
  if (warnings.length > 0) return result('allow_with_warnings', 'warned', 'Governance passed with warnings.', evidenceFromGates(warnings));
  if (applicable.length > 0 && applicable.every((gate) => gate.status === 'pass')) return result('allow', 'passed', 'All applicable governance gates passed.', evidenceFromGates(applicable));
  return result('no_decision', 'not_applicable', 'Governance policy did not produce an applicable decision.', evidenceFromGates(gateResults));
};
