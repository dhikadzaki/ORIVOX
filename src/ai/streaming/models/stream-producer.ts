import type { StreamMetadata } from './stream-metadata.js';

export type StreamProducerSource =
  | 'stream_controller'
  | 'event_system'
  | 'observability'
  | 'governance'
  | 'test';

export type StreamProducer = Readonly<{
  producerId: string;
  source: StreamProducerSource;
  metadata: StreamMetadata;
}>;
