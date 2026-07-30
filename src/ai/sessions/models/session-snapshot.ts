import type { ExecutionBinding } from './execution-binding.js';
import type { GovernanceBinding } from './governance-binding.js';
import type { ReportBinding } from './report-binding.js';
import type { SessionBinding } from './session-binding.js';
import type { SessionContext } from './session-context.js';
import type { SessionError } from './session-error.js';
import type { SessionMetadata } from './session-metadata.js';
import type { SessionStatus } from './session-status.js';
import type { SessionType } from './session-type.js';
import type { SessionWarning } from './session-warning.js';
import type { StreamBinding } from './stream-binding.js';

export type SessionSnapshot = Readonly<{
  schemaVersion: string;
  sessionId: string;
  type: SessionType;
  status: SessionStatus;
  context: SessionContext;
  bindings: readonly SessionBinding[];
  executionBindings: readonly ExecutionBinding[];
  streamBindings: readonly StreamBinding[];
  governanceBindings: readonly GovernanceBinding[];
  reportBindings: readonly ReportBinding[];
  warnings: readonly SessionWarning[];
  errors: readonly SessionError[];
  metadata: SessionMetadata;
}>;
