import type { StreamEventName } from './stream-event-name.js';
import type { StreamEventType } from './stream-event-type.js';
import type { StreamMetadata } from './stream-metadata.js';
import type { StreamPayload } from './stream-payloads.js';
import type { StreamConsumerVisibility } from './stream-visibility.js';

export type StreamSourceType =
  | 'event_system'
  | 'timeline'
  | 'metrics'
  | 'diagnostics'
  | 'report'
  | 'governance'
  | 'content'
  | 'lifecycle'
  | 'progress'
  | 'warning'
  | 'error'
  | 'completion'
  | 'test';

export type StreamSourceMapping<TPayload extends StreamPayload = StreamPayload> = Readonly<{
  sourceType: StreamSourceType;
  sourceId?: string;
  sourceSequence?: number;
  eventType: StreamEventType;
  eventName: StreamEventName;
  payload: TPayload;
  visibility: StreamConsumerVisibility;
  metadata: StreamMetadata;
  required: boolean;
}>;
