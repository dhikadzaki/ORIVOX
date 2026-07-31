import type { SessionMetadata } from './session-metadata.js';
import type { SessionStatus } from './session-status.js';

export type SessionResumeCursor = Readonly<{
  sessionId: string;
  lastKnownStatus?: SessionStatus;
  lastExecutionId?: string;
  lastStreamId?: string;
  lastStreamSequence?: number;
  lastGovernanceId?: string;
  metadata: SessionMetadata;
}>;
