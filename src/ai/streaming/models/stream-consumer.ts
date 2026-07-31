import type { StreamMetadata } from './stream-metadata.js';
import type { StreamConsumerVisibility } from './stream-visibility.js';

export type StreamConsumer = Readonly<{
  consumerId: string;
  label?: string;
  visibility: StreamConsumerVisibility;
  metadata: StreamMetadata;
}>;
