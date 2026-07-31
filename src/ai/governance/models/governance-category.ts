export type GovernanceCategory =
  | 'lifecycle'
  | 'metrics'
  | 'diagnostics'
  | 'report'
  | 'safety'
  | 'confidence'
  | 'retry'
  | 'fallback'
  | 'token'
  | 'performance'
  | 'provider'
  | 'serialization'
  | 'evidence'
  | 'architecture'
  | 'approval'
  | 'compliance'
  | 'policy';

export const GOVERNANCE_CATEGORY_ORDER = Object.freeze([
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
  'approval',
  'compliance',
  'policy',
] as const);
