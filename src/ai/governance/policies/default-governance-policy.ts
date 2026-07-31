import type { GovernancePolicy, GovernanceQualityGateDefinition } from '../models/index.js';

export const DEFAULT_GOVERNANCE_POLICY_ID = 'orivox.default.governance.standard';

export const DEFAULT_REQUIRED_GATES = Object.freeze([
  'input_availability',
  'lifecycle_validity',
  'metrics_availability',
  'diagnostics_availability',
  'execution_report_availability',
  'safety',
  'confidence',
  'serialization_safety',
  'evidence_completeness',
  'architecture_boundary',
  'final_approval',
] as const);

export const DEFAULT_OPTIONAL_GATES = Object.freeze([
  'retry',
  'fallback',
  'token_boundary',
  'performance',
  'provider_reliability',
  'export_readiness',
] as const);

const gateDefinition = (gateId: string, required: boolean): GovernanceQualityGateDefinition => Object.freeze({
  gateId,
  required,
  enabled: true,
});

export const DEFAULT_GOVERNANCE_POLICY: GovernancePolicy = Object.freeze({
  id: DEFAULT_GOVERNANCE_POLICY_ID,
  name: 'ORIVOX Standard Governance Policy',
  version: '1.0',
  status: 'active',
  description: 'Conservative standard governance policy for completed AI observability artifacts.',
  profile: 'standard',
  appliesTo: Object.freeze([Object.freeze({})]),
  requiredInputs: Object.freeze(['timeline', 'metrics', 'diagnostics', 'execution_report', 'policy'] as const),
  qualityGates: Object.freeze([
    ...DEFAULT_REQUIRED_GATES.map((gateId) => gateDefinition(gateId, true)),
    ...DEFAULT_OPTIONAL_GATES.map((gateId) => gateDefinition(gateId, false)),
  ]),
  thresholds: Object.freeze({
    minimumConfidenceScore: 0.6,
    maximumRetryCount: 3,
    maximumFallbackCount: 1,
    requireDiagnosticsSnapshot: true,
    requireExecutionReport: true,
    requireEvidence: true,
    requireSerializationSafety: true,
  }),
  riskRules: Object.freeze([]),
  complianceRules: Object.freeze([]),
  approvalRules: Object.freeze([]),
  metadata: Object.freeze({ phase: '4.3K.2', level: 'standard' }),
});
