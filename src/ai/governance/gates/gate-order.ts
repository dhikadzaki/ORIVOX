export const GOVERNANCE_GATE_ORDER = Object.freeze([
  'input_availability',
  'lifecycle_validity',
  'metrics_availability',
  'diagnostics_availability',
  'execution_report_availability',
  'safety',
  'confidence',
  'retry',
  'fallback',
  'token_boundary',
  'performance',
  'provider_reliability',
  'serialization_safety',
  'evidence_completeness',
  'architecture_boundary',
  'export_readiness',
  'final_approval',
] as const);

export type GovernanceGateId = typeof GOVERNANCE_GATE_ORDER[number];

export const isGovernanceGateId = (value: string): value is GovernanceGateId =>
  GOVERNANCE_GATE_ORDER.includes(value as GovernanceGateId);

export const governanceGateOrderOf = (gateId: string): number => {
  const index = GOVERNANCE_GATE_ORDER.indexOf(gateId as GovernanceGateId);
  return index < 0 ? Number.MAX_SAFE_INTEGER : index;
};
