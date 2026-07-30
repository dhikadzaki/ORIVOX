import { deepFreeze } from '../../../core/deep-freeze.js';
import { classifyDownstreamUsage } from '../approval/index.js';
import { deduplicateGovernanceEvidence } from '../evidence/index.js';
import { governanceGateOrderOf } from '../gates/index.js';
import type { ApprovalResult, ComplianceFinding, GovernanceError, GovernanceEvidence, GovernanceFinding, GovernanceMetadata, GovernanceSeverity, GovernanceSnapshot, GovernanceStatus, GovernanceSummary, GovernanceWarning, QualityGateResult, ResolvedGovernancePolicy, RiskAssessment } from '../models/index.js';

export type GovernanceSnapshotBuilderInput = Readonly<{
  executionId: string;
  policy: ResolvedGovernancePolicy;
  status: GovernanceStatus;
  qualityGates: readonly QualityGateResult[];
  findings: readonly GovernanceFinding[];
  risks: readonly RiskAssessment[];
  compliance: readonly ComplianceFinding[];
  approval: ApprovalResult;
  evidence: readonly GovernanceEvidence[];
  warnings: readonly GovernanceWarning[];
  errors: readonly GovernanceError[];
  metadata?: GovernanceMetadata;
}>;

export type GovernanceSnapshotBuilder = Readonly<{
  build: (input: GovernanceSnapshotBuilderInput) => GovernanceSnapshot;
}>;

const SEVERITY_ORDER: Readonly<Record<GovernanceSeverity, number>> = Object.freeze({
  info: 0,
  low: 1,
  medium: 2,
  high: 3,
  critical: 4,
});

const byGateOrder = (left: QualityGateResult, right: QualityGateResult): number =>
  governanceGateOrderOf(left.gateId) - governanceGateOrderOf(right.gateId) || left.gateId.localeCompare(right.gateId);

const highestSeverity = (items: readonly { readonly severity?: GovernanceSeverity }[]): GovernanceSeverity => {
  let highest: GovernanceSeverity = 'info';
  for (const item of items) {
    if (item.severity !== undefined && SEVERITY_ORDER[item.severity] > SEVERITY_ORDER[highest]) highest = item.severity;
  }
  return highest;
};

export const buildGovernanceSummary = (details: {
  readonly status: GovernanceStatus;
  readonly qualityGates: readonly QualityGateResult[];
  readonly findings: readonly GovernanceFinding[];
  readonly risks: readonly RiskAssessment[];
  readonly compliance: readonly ComplianceFinding[];
  readonly warnings: readonly GovernanceWarning[];
}): GovernanceSummary => Object.freeze({
  title: `Governance ${details.status}`,
  description: 'Governance summary derived from completed observability artifacts and governance evaluation outputs.',
  highestSeverity: highestSeverity([...details.qualityGates, ...details.findings, ...details.warnings]),
  totalGates: details.qualityGates.length,
  passedGates: details.qualityGates.filter((gate) => gate.status === 'pass').length,
  warnedGates: details.qualityGates.filter((gate) => gate.status === 'warn').length,
  failedGates: details.qualityGates.filter((gate) => gate.status === 'fail').length,
  blockedGates: details.qualityGates.filter((gate) => gate.status === 'blocked').length,
  totalFindings: details.findings.length,
  totalRisks: details.risks.length,
  totalComplianceFindings: details.compliance.length,
  requiresReview: details.risks.some((risk) => risk.requiresReview) || details.qualityGates.some((gate) => gate.status === 'blocked'),
});

const byId = <T extends { readonly id: string }>(left: T, right: T): number => left.id.localeCompare(right.id);

export const buildGovernanceSnapshot = (input: GovernanceSnapshotBuilderInput): GovernanceSnapshot => {
  const qualityGates = Object.freeze([...input.qualityGates].sort(byGateOrder));
  const findings = Object.freeze([...input.findings].sort(byId));
  const risks = Object.freeze([...input.risks].sort(byId));
  const compliance = Object.freeze([...input.compliance].sort(byId));
  const warnings = Object.freeze([...input.warnings].sort((left, right) => left.code.localeCompare(right.code)));
  const errors = Object.freeze([...input.errors].sort((left, right) => left.code.localeCompare(right.code)));
  const evidence = deduplicateGovernanceEvidence([
    ...input.evidence,
    ...qualityGates.flatMap((gate) => gate.evidence),
    ...findings.flatMap((finding) => finding.evidence),
    ...risks.flatMap((risk) => risk.evidence),
    ...compliance.flatMap((finding) => finding.evidence),
    ...input.approval.evidence,
  ]);
  const summary = buildGovernanceSummary({ status: input.status, qualityGates, findings, risks, compliance, warnings });
  const snapshot: GovernanceSnapshot = {
    schemaVersion: '1.0',
    executionId: input.executionId,
    status: input.status,
    decision: input.approval.decision,
    summary,
    policy: Object.freeze({ id: input.policy.policyId, version: input.policy.policyVersion }),
    qualityGates,
    findings,
    risks,
    compliance,
    approval: input.approval,
    downstreamUsage: classifyDownstreamUsage(input.approval.decision, input.approval.reason, input.approval.evidence),
    evidence,
    warnings,
    errors,
    metadata: Object.freeze({ ...(input.metadata ?? {}), profileId: input.policy.profileId }),
  };
  return deepFreeze(snapshot) as GovernanceSnapshot;
};

export const createGovernanceSnapshotBuilder = (): GovernanceSnapshotBuilder => Object.freeze({
  build: buildGovernanceSnapshot,
});
