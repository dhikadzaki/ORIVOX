export type SessionType =
  | 'architecture_design'
  | 'architecture_review'
  | 'architecture_refinement'
  | 'evaluation'
  | 'governance_review'
  | 'streaming_delivery'
  | 'general';

export const SESSION_TYPES = Object.freeze([
  'architecture_design',
  'architecture_review',
  'architecture_refinement',
  'evaluation',
  'governance_review',
  'streaming_delivery',
  'general',
] as const satisfies readonly SessionType[]);

export const isSessionType = (value: unknown): value is SessionType =>
  typeof value === 'string' && SESSION_TYPES.includes(value as SessionType);
