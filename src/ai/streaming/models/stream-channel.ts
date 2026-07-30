import type { StreamMetadata } from './stream-metadata.js';

export type StreamChannel = Readonly<{
  channelId: string;
  streamId: string;
  executionId: string;
  name?: string;
  metadata: StreamMetadata;
}>;
