export type GovernanceDecision =
  | 'allow'
  | 'allow_with_warnings'
  | 'reject'
  | 'block'
  | 'send_to_review'
  | 'no_decision';

export const GOVERNANCE_DECISION_ORDER = Object.freeze([
  'block',
  'send_to_review',
  'reject',
  'allow_with_warnings',
  'allow',
  'no_decision',
] as const);
