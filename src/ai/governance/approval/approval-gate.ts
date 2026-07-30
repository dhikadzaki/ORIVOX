import type { ApprovalResult, ApprovalStatus, ComplianceFinding, GovernanceDecision, GovernanceError, GovernanceEvidence, GovernanceStatus, GovernanceWarning, QualityGateResult, ResolvedGovernancePolicy, RiskAssessment } from '../models/index.js';
import { deduplicateGovernanceEvidence } from '../evidence/index.js';

export type ApprovalGateInput = Readonly<{
  gateResults: readonly QualityGateResult[];
  risks: readonly RiskAssessment[];
  compliance: readonly ComplianceFinding[];
  policy: ResolvedGovernancePolicy;
  evidence: readonly GovernanceEvidence[];
  warnings: readonly GovernanceWarning[];
  errors: readonly GovernanceError[];
}>;

export type ApprovalGateResult = Readonly<{
  approval: ApprovalResult;
  decision: GovernanceDecision;
  status: GovernanceStatus;
}>;

export type ApprovalGate = Readonly<{
  evaluate: (input: ApprovalGateInput) => ApprovalGateResult;
}>;

const approvalStatusForDecision = (decision: GovernanceDecision): ApprovalStatus => {
  if (decision === 'allow') return 'approved';
  if (decision === 'allow_with_warnings') return 'approved_with_warnings';
  if (decision === 'reject') return 'rejected';
  if (decision === 'block') return 'blocked';
  if (decision === 'send_to_review') return 'review_required';
  return 'not_evaluated';
};

const governanceStatusForDecision = (decision: GovernanceDecision): GovernanceStatus => {
  if (decision === 'allow') return 'passed';
  if (decision === 'allow_with_warnings') return 'warned';
  if (decision === 'reject') return 'failed';
  if (decision === 'block') return 'blocked';
  if (decision === 'send_to_review') return 'needs_review';
  return 'not_applicable';
};

const reasonEvidence = (ref: string, label: string, value: string | number | boolean): GovernanceEvidence => Object.freeze({
  id: `ev.governance.engine.${ref}.001`,
  source: 'governance_engine',
  ref,
  label,
  value,
  safe: true,
});

const relatedIds = <T extends { readonly id: string }>(items: readonly T[]): readonly string[] =>
  Object.freeze(items.map((item) => item.id).sort((left, right) => left.localeCompare(right)));

const gateIds = (items: readonly QualityGateResult[]): readonly string[] =>
  Object.freeze(items.map((item) => item.gateId).sort((left, right) => left.localeCompare(right)));

export const evaluateApprovalGate = (input: ApprovalGateInput): ApprovalGateResult => {
  const blockedGates = input.gateResults.filter((gate) => gate.status === 'blocked');
  const failedRequiredGates = input.gateResults.filter((gate) => gate.required && gate.status === 'fail');
  const criticalRisks = input.risks.filter((risk) => risk.level === 'critical');
  const highRisks = input.risks.filter((risk) => risk.level === 'high');
  const mediumRisks = input.risks.filter((risk) => risk.level === 'medium');
  const requiredComplianceFailures = input.compliance.filter((finding) => finding.required && finding.status === 'non_compliant');
  const unknownRequiredCompliance = input.compliance.filter((finding) => finding.required && finding.status === 'unknown');
  const partialCompliance = input.compliance.filter((finding) => finding.status === 'partially_compliant');
  const insufficientEvidence = input.evidence.length === 0 || input.errors.some((error) => error.code.includes('EVIDENCE'));
  let decision: GovernanceDecision = 'allow';
  let reason = 'Execution is approved for downstream use by governance policy.';
  if (blockedGates.length > 0 || criticalRisks.length > 0 || requiredComplianceFailures.some((finding) => finding.metadata.critical === true)) {
    // block is only a governance decision label; ApprovalGate never controls runtime execution.
    decision = 'block';
    reason = 'A critical block-level governance issue is present.';
  } else if (insufficientEvidence || unknownRequiredCompliance.length > 0 || highRisks.some((risk) => risk.requiresReview)) {
    decision = 'send_to_review';
    reason = 'Governance requires review because evidence is insufficient or ambiguity is present.';
  } else if (failedRequiredGates.length > 0 || requiredComplianceFailures.length > 0 || highRisks.length > 0) {
    decision = 'reject';
    reason = 'Governance rejected downstream use because required checks failed.';
  } else if (input.warnings.length > 0 || mediumRisks.length > 0 || partialCompliance.length > 0 || input.gateResults.some((gate) => gate.status === 'warn')) {
    decision = 'allow_with_warnings';
    reason = 'Governance approved downstream use with warnings or restrictions.';
  } else if (input.gateResults.length === 0 || input.policy.requiredGateIds.length === 0) {
    decision = 'no_decision';
    reason = 'Governance policy did not apply to this execution.';
  }
  const status = governanceStatusForDecision(decision);
  const approvalEvidence = deduplicateGovernanceEvidence([
    ...input.evidence,
    ...blockedGates.flatMap((gate) => gate.evidence),
    ...failedRequiredGates.flatMap((gate) => gate.evidence),
    ...criticalRisks.flatMap((risk) => risk.evidence),
    ...highRisks.flatMap((risk) => risk.evidence),
    ...requiredComplianceFailures.flatMap((finding) => finding.evidence),
    reasonEvidence('approval.decision', 'decision', decision),
  ]);
  const approval: ApprovalResult = Object.freeze({
    status: approvalStatusForDecision(decision),
    decision,
    approved: decision === 'allow' || decision === 'allow_with_warnings',
    requiresReview: decision === 'send_to_review',
    reason,
    evidence: approvalEvidence,
    relatedGateIds: gateIds([...blockedGates, ...failedRequiredGates]),
    relatedFindingIds: Object.freeze([]),
    relatedRiskIds: relatedIds([...criticalRisks, ...highRisks]),
    relatedComplianceFindingIds: relatedIds(requiredComplianceFailures),
    metadata: Object.freeze({ warningCount: input.warnings.length, errorCount: input.errors.length }),
  });
  return Object.freeze({ approval, decision, status });
};

export const createApprovalGate = (): ApprovalGate => Object.freeze({
  evaluate: evaluateApprovalGate,
});
