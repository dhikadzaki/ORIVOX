export type GovernanceSeverity =
  | 'info'
  | 'low'
  | 'medium'
  | 'high'
  | 'critical';

export const GOVERNANCE_SEVERITY_ORDER = Object.freeze([
  'critical',
  'high',
  'medium',
  'low',
  'info',
] as const);
