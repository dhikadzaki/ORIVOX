import type { GovernanceDecision, GovernanceStatus } from '../../governance/models/index.js';
import type { StreamErrorCategory } from './stream-error-category.js';
import type { StreamMetadata } from './stream-metadata.js';
import type { StreamStatus } from './stream-status.js';
import type { StreamWarningCategory } from './stream-warning-category.js';

export type StreamJsonPrimitive = string | number | boolean | null;
export type StreamJsonValue = StreamJsonPrimitive | readonly StreamJsonValue[] | { readonly [key: string]: StreamJsonValue };
export type StreamJsonRecord = Readonly<Record<string, StreamJsonValue>>;

export type StreamLifecyclePayload = Readonly<{
  status: StreamStatus;
  previousStatus?: StreamStatus;
  safeSummary: string;
}>;

export type StreamProgressPayload = Readonly<{
  progress: number;
  stage?: string;
  safeSummary: string;
}>;

export type StreamContentChunkPayload = Readonly<{
  chunkIndex: number;
  contentType: 'text' | 'markdown' | 'json' | 'safe_reference';
  content: string;
  final: boolean;
  safe: boolean;
}>;

export type StreamObservationPayload = Readonly<{
  source: 'event_system' | 'timeline' | 'system';
  sourceId?: string;
  sourceSequence?: number;
  safeSummary: string;
  metadata: StreamMetadata;
}>;

export type StreamMetricsPayload = Readonly<{
  status: string;
  safeSummary: string;
  values: StreamJsonRecord;
}>;

export type StreamDiagnosticsPayload = Readonly<{
  diagnosticId?: string;
  severity: 'info' | 'warning' | 'error' | 'critical';
  category: string;
  title: string;
  safeSummary: string;
}>;

export type StreamReportPayload = Readonly<{
  reportId?: string;
  status: string;
  ready: boolean;
  safeSummary: string;
}>;

export type StreamGovernancePayload = Readonly<{
  governanceId?: string;
  decision: GovernanceDecision;
  status: GovernanceStatus;
  safeSummary: string;
  informationalOnly: true;
}>;

export type StreamWarningPayload = Readonly<{
  code: string;
  category: StreamWarningCategory;
  severity: 'low' | 'medium' | 'high';
  message: string;
  metadata: StreamMetadata;
}>;

export type StreamErrorPayload = Readonly<{
  code: string;
  category: StreamErrorCategory;
  severity: 'medium' | 'high' | 'critical';
  message: string;
  recoverable: boolean;
  metadata: StreamMetadata;
}>;

export type StreamCompletionPayload = Readonly<{
  status: Extract<StreamStatus, 'completed' | 'failed' | 'closed'>;
  finalSequence: number;
  safeSummary: string;
  governanceDecision?: GovernanceDecision;
}>;

export type StreamPayload =
  | StreamLifecyclePayload
  | StreamProgressPayload
  | StreamContentChunkPayload
  | StreamObservationPayload
  | StreamMetricsPayload
  | StreamDiagnosticsPayload
  | StreamReportPayload
  | StreamGovernancePayload
  | StreamWarningPayload
  | StreamErrorPayload
  | StreamCompletionPayload
  | StreamJsonRecord;
