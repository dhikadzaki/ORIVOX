import { GOVERNANCE_GATE_ORDER } from '../gates/gate-order.js';
import type { GovernancePolicy, GovernanceQualityGateDefinition } from '../models/index.js';
import { DEFAULT_GOVERNANCE_POLICY } from './default-governance-policy.js';

export const ENTERPRISE_GOVERNANCE_POLICY_ID = 'orivox.default.governance.enterprise';

const gateDefinition = (gateId: string): GovernanceQualityGateDefinition => Object.freeze({
  gateId,
  required: true,
  enabled: true,
});

export const ENTERPRISE_GOVERNANCE_POLICY: GovernancePolicy = Object.freeze({
  ...DEFAULT_GOVERNANCE_POLICY,
  id: ENTERPRISE_GOVERNANCE_POLICY_ID,
  name: 'ORIVOX Enterprise Governance Policy',
  description: 'Enterprise governance policy requiring every governance quality gate.',
  profile: 'enterprise',
  qualityGates: Object.freeze(GOVERNANCE_GATE_ORDER.map(gateDefinition)),
  thresholds: Object.freeze({
    ...DEFAULT_GOVERNANCE_POLICY.thresholds,
    minimumConfidenceScore: 0.8,
    maximumRetryCount: 1,
    maximumFallbackCount: 1,
    maximumCriticalFindingCount: 0,
  }),
  metadata: Object.freeze({ phase: '4.3K.2', level: 'enterprise' }),
});
