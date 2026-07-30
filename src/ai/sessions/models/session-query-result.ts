import type { SessionError } from './session-error.js';
import type { SessionMetadata } from './session-metadata.js';
import type { SessionSnapshot } from './session-snapshot.js';
import type { SessionWarning } from './session-warning.js';

export type SessionQueryResult = Readonly<{
  found: boolean;
  snapshot?: SessionSnapshot;
  warnings: readonly SessionWarning[];
  errors: readonly SessionError[];
  metadata: SessionMetadata;
}>;
