import type { SessionMetadata } from './session-metadata.js';

export type ReportBindingStatus = 'not_ready' | 'ready' | 'failed' | 'detached';

export type ReportBinding = Readonly<{
  bindingId: string;
  sessionId: string;
  reportId: string;
  executionId?: string;
  status: ReportBindingStatus;
  safeSummary?: string;
  metadata: SessionMetadata;
}>;
