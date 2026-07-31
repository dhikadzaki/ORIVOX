import type { StreamStatus } from '../models/index.js';

export const STREAM_ALLOWED_TRANSITIONS = Object.freeze({
  created: Object.freeze(['open', 'failed', 'closed'] as const),
  open: Object.freeze(['active', 'failed', 'closed'] as const),
  active: Object.freeze(['draining', 'completed', 'failed', 'closed'] as const),
  draining: Object.freeze(['completed', 'failed', 'closed'] as const),
  completed: Object.freeze(['closed'] as const),
  failed: Object.freeze(['closed'] as const),
  closed: Object.freeze([] as const),
} satisfies Readonly<Record<StreamStatus, readonly StreamStatus[]>>);

export const STREAM_FORBIDDEN_TRANSITIONS = Object.freeze([
  Object.freeze({ from: 'closed', to: 'created' }),
  Object.freeze({ from: 'closed', to: 'open' }),
  Object.freeze({ from: 'closed', to: 'active' }),
  Object.freeze({ from: 'closed', to: 'draining' }),
  Object.freeze({ from: 'closed', to: 'completed' }),
  Object.freeze({ from: 'closed', to: 'failed' }),
] as const);

export const canTransitionStreamStatus = (from: StreamStatus, to: StreamStatus): boolean =>
  from === to || (STREAM_ALLOWED_TRANSITIONS[from] as readonly StreamStatus[]).includes(to);
