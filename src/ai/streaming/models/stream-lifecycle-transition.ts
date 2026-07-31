import type { StreamEventName } from './stream-event-name.js';
import type { StreamMetadata } from './stream-metadata.js';
import type { StreamStatus } from './stream-status.js';

export type StreamLifecycleTransition = Readonly<{
  streamId: string;
  executionId: string;
  from: StreamStatus;
  to: StreamStatus;
  eventName: StreamEventName;
  allowed: boolean;
  metadata: StreamMetadata;
}>;
