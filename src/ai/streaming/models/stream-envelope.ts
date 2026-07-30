import type { StreamDeliveryMode } from './stream-delivery-mode.js';
import type { StreamEventName } from './stream-event-name.js';
import type { StreamEventType } from './stream-event-type.js';
import type { StreamMetadata } from './stream-metadata.js';
import { createStreamMetadata } from './stream-metadata.js';
import type { StreamPayload } from './stream-payloads.js';
import type { StreamConsumerVisibility } from './stream-visibility.js';

export const STREAM_SCHEMA_VERSION = '1.0';

export type StreamEnvelope<TPayload extends StreamPayload = StreamPayload> = Readonly<{
  schemaVersion: typeof STREAM_SCHEMA_VERSION;
  streamId: string;
  executionId: string;
  eventId: string;
  sequence: number;
  eventType: StreamEventType;
  eventName: StreamEventName;
  visibility: StreamConsumerVisibility;
  deliveryMode: StreamDeliveryMode;
  payload: TPayload;
  metadata: StreamMetadata;
}>;

export type StreamEnvelopeInput<TPayload extends StreamPayload = StreamPayload> = Readonly<{
  streamId: string;
  executionId: string;
  sequence: number;
  eventType: StreamEventType;
  eventName: StreamEventName;
  visibility?: StreamConsumerVisibility;
  deliveryMode?: StreamDeliveryMode;
  payload: TPayload;
  metadata?: StreamMetadata;
  eventId?: string;
}>;

export const deterministicStreamEventId = (streamId: string, sequence: number): string =>
  `stream.${streamId}.${sequence}`;

export const createStreamEnvelope = <TPayload extends StreamPayload>(input: StreamEnvelopeInput<TPayload>): StreamEnvelope<TPayload> => Object.freeze({
  schemaVersion: STREAM_SCHEMA_VERSION,
  streamId: input.streamId,
  executionId: input.executionId,
  eventId: input.eventId ?? deterministicStreamEventId(input.streamId, input.sequence),
  sequence: input.sequence,
  eventType: input.eventType,
  eventName: input.eventName,
  visibility: input.visibility ?? 'safe_external',
  deliveryMode: input.deliveryMode ?? 'live',
  payload: Object.freeze(input.payload),
  metadata: createStreamMetadata(input.metadata),
});
