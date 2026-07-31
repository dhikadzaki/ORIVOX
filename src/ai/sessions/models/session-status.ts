export type SessionStatus =
  | 'created'
  | 'open'
  | 'active'
  | 'idle'
  | 'suspended'
  | 'completed'
  | 'failed'
  | 'closed'
  | 'expired';

export const SESSION_STATUSES = Object.freeze([
  'created',
  'open',
  'active',
  'idle',
  'suspended',
  'completed',
  'failed',
  'closed',
  'expired',
] as const satisfies readonly SessionStatus[]);

export const TERMINAL_SESSION_STATUSES = Object.freeze([
  'completed',
  'failed',
  'closed',
  'expired',
] as const satisfies readonly SessionStatus[]);

export const isSessionStatus = (value: unknown): value is SessionStatus =>
  typeof value === 'string' && SESSION_STATUSES.includes(value as SessionStatus);
