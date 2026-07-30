import type { SessionMetadata, SessionStatus } from '../models/index.js';

export type SessionLifecycleTransition = Readonly<{
  sessionId: string;
  from: SessionStatus;
  to: SessionStatus;
  allowed: boolean;
  safeSummary: string;
  metadata: SessionMetadata;
}>;

export const createSessionLifecycleTransition = (details: Omit<SessionLifecycleTransition, 'allowed'>): SessionLifecycleTransition => Object.freeze({
  ...details,
  allowed: true,
  metadata: Object.freeze({ ...details.metadata }),
});
