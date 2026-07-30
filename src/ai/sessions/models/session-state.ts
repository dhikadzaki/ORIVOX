import type { SessionBinding } from './session-binding.js';
import type { SessionContext } from './session-context.js';
import type { SessionError } from './session-error.js';
import type { SessionMetadata } from './session-metadata.js';
import type { SessionStatus } from './session-status.js';
import type { SessionType } from './session-type.js';
import type { SessionWarning } from './session-warning.js';

export const SESSION_SCHEMA_VERSION = '1.0';

export type SessionState = Readonly<{
  schemaVersion: typeof SESSION_SCHEMA_VERSION;
  sessionId: string;
  type: SessionType;
  status: SessionStatus;
  context: SessionContext;
  bindings: readonly SessionBinding[];
  warnings: readonly SessionWarning[];
  errors: readonly SessionError[];
  metadata: SessionMetadata;
}>;
