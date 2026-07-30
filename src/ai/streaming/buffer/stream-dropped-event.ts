import type { StreamEventName, StreamEventType, StreamMetadata } from '../models/index.js';

export type StreamDroppedEvent = Readonly<{
  streamId: string;
  executionId: string;
  eventId: string;
  sequence: number;
  eventType: StreamEventType;
  eventName: StreamEventName;
  reason: 'buffer_limit' | 'drop_policy' | 'backpressure' | 'visibility';
  required: boolean;
  safeSummary: string;
  metadata: StreamMetadata;
}>;
