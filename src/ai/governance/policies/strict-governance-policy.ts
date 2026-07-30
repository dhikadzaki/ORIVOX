import type { GovernancePolicy, GovernanceQualityGateDefinition } from '../models/index.js';
import { DEFAULT_GOVERNANCE_POLICY, DEFAULT_REQUIRED_GATES } from './default-governance-policy.js';

export const STRICT_GOVERNANCE_POLICY_ID = 'orivox.default.governance.strict';

const strictRequiredGates = Object.freeze([
  ...DEFAULT_REQUIRED_GATES,
  'retry',
  'fallback',
  'token_boundary',
  'performance',
  'provider_reliability',
  'export_readiness',
] as const);

const gateDefinition = (gateId: string): GovernanceQualityGateDefinition => Object.freeze({
  gateId,
  required: true,
  enabled: true,
});

export const STRICT_GOVERNANCE_POLICY: GovernancePolicy = Object.freeze({
  ...DEFAULT_GOVERNANCE_POLICY,
  id: STRICT_GOVERNANCE_POLICY_ID,
  name: 'ORIVOX Strict Governance Policy',
  description: 'Strict governance policy requiring all standard and operational quality gates.',
  profile: 'strict',
  qualityGates: Object.freeze(strictRequiredGates.map(gateDefinition)),
  thresholds: Object.freeze({
    ...DEFAULT_GOVERNANCE_POLICY.thresholds,
    minimumConfidenceScore: 0.7,
    maximumRetryCount: 2,
    maximumFallbackCount: 1,
  }),
  metadata: Object.freeze({ phase: '4.3K.2', level: 'strict' }),
});
