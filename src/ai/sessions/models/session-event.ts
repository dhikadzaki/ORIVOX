import type { SessionMetadata } from './session-metadata.js';
import type { SessionStatus } from './session-status.js';

export type SessionEvent = Readonly<{
  sessionId: string;
  sequence: number;
  eventName: 'session.created' | 'session.opened' | 'session.activated' | 'session.idled' | 'session.suspended' | 'session.completed' | 'session.failed' | 'session.closed' | 'session.expired' | 'session.binding.updated' | 'session.resume.planned';
  status: SessionStatus;
  safeSummary: string;
  metadata: SessionMetadata;
}>;
