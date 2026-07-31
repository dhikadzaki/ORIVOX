import type { SessionBindingStatus } from './session-binding.js';
import type { SessionMetadata } from './session-metadata.js';

export type ExecutionBinding = Readonly<{
  bindingId: string;
  sessionId: string;
  executionId: string;
  status: SessionBindingStatus;
  timelineRef?: string;
  metricsRef?: string;
  diagnosticsRef?: string;
  reportRef?: string;
  safeSummary?: string;
  metadata: SessionMetadata;
}>;
