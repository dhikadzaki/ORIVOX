import type { ApprovalResult, ComplianceFinding, DownstreamUsageReadiness, GovernanceDecision, GovernanceEvidence, GovernanceSnapshot, GovernanceStatus, GovernanceSummary, QualityGateResult, RiskAssessment } from '../models/index.js';

export type GovernanceQueryApi = Readonly<{
  getStatus: (snapshot: GovernanceSnapshot) => GovernanceStatus;
  getDecision: (snapshot: GovernanceSnapshot) => GovernanceDecision;
  getFailedGates: (snapshot: GovernanceSnapshot) => readonly QualityGateResult[];
  getWarningGates: (snapshot: GovernanceSnapshot) => readonly QualityGateResult[];
  getBlockedGates: (snapshot: GovernanceSnapshot) => readonly QualityGateResult[];
  getCriticalRisks: (snapshot: GovernanceSnapshot) => readonly RiskAssessment[];
  getComplianceFailures: (snapshot: GovernanceSnapshot) => readonly ComplianceFinding[];
  requiresReview: (snapshot: GovernanceSnapshot) => boolean;
  getApprovalResult: (snapshot: GovernanceSnapshot) => ApprovalResult;
  getEvidenceForFinding: (snapshot: GovernanceSnapshot, findingId: string) => readonly GovernanceEvidence[];
  getEvidenceForGate: (snapshot: GovernanceSnapshot, gateId: string) => readonly GovernanceEvidence[];
  getDownstreamUsageReadiness: (snapshot: GovernanceSnapshot) => DownstreamUsageReadiness;
  getSummary: (snapshot: GovernanceSnapshot) => GovernanceSummary;
}>;

export const getGovernanceStatus = (snapshot: GovernanceSnapshot): GovernanceStatus => snapshot.status;

export const getGovernanceDecision = (snapshot: GovernanceSnapshot): GovernanceDecision => snapshot.decision;

export const getFailedGovernanceGates = (snapshot: GovernanceSnapshot): readonly QualityGateResult[] =>
  Object.freeze(snapshot.qualityGates.filter((gate) => gate.status === 'fail'));

export const getWarningGovernanceGates = (snapshot: GovernanceSnapshot): readonly QualityGateResult[] =>
  Object.freeze(snapshot.qualityGates.filter((gate) => gate.status === 'warn'));

export const getBlockedGovernanceGates = (snapshot: GovernanceSnapshot): readonly QualityGateResult[] =>
  Object.freeze(snapshot.qualityGates.filter((gate) => gate.status === 'blocked'));

export const getCriticalGovernanceRisks = (snapshot: GovernanceSnapshot): readonly RiskAssessment[] =>
  Object.freeze(snapshot.risks.filter((risk) => risk.level === 'critical'));

export const getGovernanceComplianceFailures = (snapshot: GovernanceSnapshot): readonly ComplianceFinding[] =>
  Object.freeze(snapshot.compliance.filter((finding) => finding.status === 'non_compliant'));

export const governanceRequiresReview = (snapshot: GovernanceSnapshot): boolean =>
  snapshot.approval.requiresReview || snapshot.decision === 'send_to_review' || snapshot.status === 'needs_review';

export const getGovernanceApprovalResult = (snapshot: GovernanceSnapshot): ApprovalResult => snapshot.approval;

export const getGovernanceEvidenceForFinding = (snapshot: GovernanceSnapshot, findingId: string): readonly GovernanceEvidence[] => {
  const finding = snapshot.findings.find((item) => item.id === findingId);
  const risk = snapshot.risks.find((item) => item.id === findingId || item.relatedFindingIds.includes(findingId));
  const compliance = snapshot.compliance.find((item) => item.id === findingId);
  return Object.freeze([...(finding?.evidence ?? []), ...(risk?.evidence ?? []), ...(compliance?.evidence ?? [])]);
};

export const getGovernanceEvidenceForGate = (snapshot: GovernanceSnapshot, gateId: string): readonly GovernanceEvidence[] => {
  const gate = snapshot.qualityGates.find((item) => item.gateId === gateId);
  const risks = snapshot.risks.filter((risk) => risk.relatedGateIds.includes(gateId));
  return Object.freeze([...(gate?.evidence ?? []), ...risks.flatMap((risk) => risk.evidence)]);
};

export const getGovernanceDownstreamUsageReadiness = (snapshot: GovernanceSnapshot): DownstreamUsageReadiness => snapshot.downstreamUsage;

export const getGovernanceSummary = (snapshot: GovernanceSnapshot): GovernanceSummary => snapshot.summary;

export const governanceQueryApi: GovernanceQueryApi = Object.freeze({
  getStatus: getGovernanceStatus,
  getDecision: getGovernanceDecision,
  getFailedGates: getFailedGovernanceGates,
  getWarningGates: getWarningGovernanceGates,
  getBlockedGates: getBlockedGovernanceGates,
  getCriticalRisks: getCriticalGovernanceRisks,
  getComplianceFailures: getGovernanceComplianceFailures,
  requiresReview: governanceRequiresReview,
  getApprovalResult: getGovernanceApprovalResult,
  getEvidenceForFinding: getGovernanceEvidenceForFinding,
  getEvidenceForGate: getGovernanceEvidenceForGate,
  getDownstreamUsageReadiness: getGovernanceDownstreamUsageReadiness,
  getSummary: getGovernanceSummary,
});
