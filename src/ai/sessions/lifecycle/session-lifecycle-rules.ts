import type { SessionStatus } from '../models/index.js';

export const SESSION_ALLOWED_TRANSITIONS = Object.freeze({
  created: Object.freeze(['open', 'failed'] as const),
  open: Object.freeze(['active', 'closed', 'failed', 'expired'] as const),
  active: Object.freeze(['idle', 'completed', 'failed'] as const),
  idle: Object.freeze(['active', 'suspended', 'completed', 'closed', 'failed', 'expired'] as const),
  suspended: Object.freeze(['idle', 'closed', 'failed', 'expired'] as const),
  completed: Object.freeze(['closed'] as const),
  failed: Object.freeze(['closed'] as const),
  closed: Object.freeze([] as const),
  expired: Object.freeze(['closed'] as const),
} satisfies Readonly<Record<SessionStatus, readonly SessionStatus[]>>);

export const SESSION_FORBIDDEN_TRANSITIONS = Object.freeze([
  Object.freeze({ from: 'closed', to: 'active' }),
  Object.freeze({ from: 'closed', to: 'open' }),
  Object.freeze({ from: 'closed', to: 'idle' }),
  Object.freeze({ from: 'closed', to: 'suspended' }),
  Object.freeze({ from: 'completed', to: 'active' }),
  Object.freeze({ from: 'completed', to: 'idle' }),
  Object.freeze({ from: 'failed', to: 'active' }),
  Object.freeze({ from: 'failed', to: 'completed' }),
  Object.freeze({ from: 'expired', to: 'active' }),
  Object.freeze({ from: 'expired', to: 'completed' }),
  Object.freeze({ from: 'created', to: 'completed' }),
  Object.freeze({ from: 'active', to: 'created' }),
  Object.freeze({ from: 'idle', to: 'created' }),
  Object.freeze({ from: 'suspended', to: 'active' }),
] as const);

export const canTransitionSessionStatus = (from: SessionStatus, to: SessionStatus): boolean =>
  from === to || (SESSION_ALLOWED_TRANSITIONS[from] as readonly SessionStatus[]).includes(to);
