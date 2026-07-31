import type { SessionBindingStatus } from './session-binding.js';
import type { SessionMetadata } from './session-metadata.js';

export type StreamBinding = Readonly<{
  bindingId: string;
  sessionId: string;
  streamId: string;
  executionId?: string;
  status: SessionBindingStatus;
  lastSequence?: number;
  safeSummary?: string;
  metadata: SessionMetadata;
}>;
