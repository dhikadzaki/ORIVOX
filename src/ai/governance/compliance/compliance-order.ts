export const GOVERNANCE_COMPLIANCE_ORDER = Object.freeze([
  'policy',
  'required_input',
  'required_gate',
  'safety',
  'confidence',
  'evidence',
  'serialization',
  'report_readiness',
  'architecture_boundary',
  'approval',
] as const);

export type GovernanceComplianceCheckId = typeof GOVERNANCE_COMPLIANCE_ORDER[number];

export const governanceComplianceOrderOf = (checkId: string): number => {
  const index = GOVERNANCE_COMPLIANCE_ORDER.indexOf(checkId as GovernanceComplianceCheckId);
  return index < 0 ? Number.MAX_SAFE_INTEGER : index;
};
