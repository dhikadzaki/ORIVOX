import type { SessionMetadata } from './session-metadata.js';
import type { SessionStatus } from './session-status.js';

export type SessionResumePlan = Readonly<{
  sessionId: string;
  resumable: boolean;
  targetStatus: SessionStatus;
  requiredBindings: readonly string[];
  safeMessage: string;
  metadata: SessionMetadata;
}>;
