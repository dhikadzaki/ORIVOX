import type { GovernanceDecision, GovernanceStatus } from '../../governance/models/index.js';
import type { SessionBindingStatus } from './session-binding.js';
import type { SessionMetadata } from './session-metadata.js';

export type GovernanceBinding = Readonly<{
  bindingId: string;
  sessionId: string;
  governanceId: string;
  executionId?: string;
  decision: GovernanceDecision;
  status: GovernanceStatus;
  bindingStatus: SessionBindingStatus;
  safeSummary?: string;
  metadata: SessionMetadata;
}>;
