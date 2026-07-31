import type { StreamMetadata, StreamReplayCursor } from '../models/index.js';

export type StreamRecoveryRequest = Readonly<{
  streamId: string;
  executionId: string;
  mode: 'replay' | 'resume' | 'snapshot';
  cursor?: StreamReplayCursor;
  metadata: StreamMetadata;
}>;
