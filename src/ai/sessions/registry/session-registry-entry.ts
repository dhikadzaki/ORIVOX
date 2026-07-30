import type { SessionMetadata, SessionStatus, SessionType } from '../models/index.js';

export type SessionRegistryEntry = Readonly<{
  sessionId: string;
  type: SessionType;
  status: SessionStatus;
  activeExecutionId?: string;
  activeStreamId?: string;
  safeLabel: string;
  metadata: SessionMetadata;
}>;
