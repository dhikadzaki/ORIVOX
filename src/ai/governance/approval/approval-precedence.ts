export const GOVERNANCE_APPROVAL_PRECEDENCE = Object.freeze([
  'critical_block_level_issue',
  'required_review',
  'required_gate_failure',
  'required_compliance_failure',
  'high_risk',
  'warning_level_concern',
  'full_approval',
  'not_applicable',
] as const);

export type GovernanceApprovalPrecedenceReason = typeof GOVERNANCE_APPROVAL_PRECEDENCE[number];

export const governanceApprovalPrecedenceOf = (reason: GovernanceApprovalPrecedenceReason): number =>
  GOVERNANCE_APPROVAL_PRECEDENCE.indexOf(reason);
