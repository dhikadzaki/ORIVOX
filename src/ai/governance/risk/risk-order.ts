import type { GovernanceCategory } from '../models/index.js';

export const GOVERNANCE_RISK_ORDER = Object.freeze([
  'lifecycle',
  'metrics',
  'diagnostics',
  'report',
  'safety',
  'confidence',
  'retry',
  'fallback',
  'token',
  'performance',
  'provider',
  'serialization',
  'evidence',
  'architecture',
  'compliance',
  'approval',
] as const satisfies readonly GovernanceCategory[]);

export const governanceRiskOrderOf = (category: GovernanceCategory): number => {
  const index = GOVERNANCE_RISK_ORDER.indexOf(category as typeof GOVERNANCE_RISK_ORDER[number]);
  return index < 0 ? Number.MAX_SAFE_INTEGER : index;
};
