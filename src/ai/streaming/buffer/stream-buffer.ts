import { orderStreamEvents } from '../events/index.js';
import type { StreamEnvelope } from '../models/index.js';
import type { StreamBufferPolicy } from './stream-buffer-policy.js';
import type { StreamDropPolicy } from './stream-drop-policy.js';
import { canDropStreamEvent, isRequiredStreamEvent } from './stream-drop-policy.js';
import type { StreamDroppedEvent } from './stream-dropped-event.js';

export type StreamBuffer = Readonly<{
  streamId: string;
  executionId: string;
  events: readonly StreamEnvelope[];
  droppedEvents: readonly StreamDroppedEvent[];
  lastSequence: number;
}>;

export type StreamBufferAppendResult = Readonly<{
  buffer: StreamBuffer;
  accepted: boolean;
  dropped?: StreamDroppedEvent;
}>;

const safeSummaryFromPayload = (payload: unknown): string => {
  if (payload !== null && typeof payload === 'object' && 'safeSummary' in payload) {
    const summary = (payload as Readonly<{ safeSummary?: unknown }>).safeSummary;
    if (typeof summary === 'string') return summary;
  }
  return 'Stream event dropped.';
};

export const createStreamBuffer = (details: {
  readonly streamId: string;
  readonly executionId: string;
  readonly events?: readonly StreamEnvelope[];
  readonly droppedEvents?: readonly StreamDroppedEvent[];
}): StreamBuffer => {
  const events = orderStreamEvents(details.events ?? []);
  const lastSequence = events.reduce((max, event) => Math.max(max, event.sequence), -1);
  return Object.freeze({
    streamId: details.streamId,
    executionId: details.executionId,
    events,
    droppedEvents: Object.freeze([...(details.droppedEvents ?? [])]),
    lastSequence,
  });
};

export const appendStreamBuffer = (
  buffer: StreamBuffer,
  envelope: StreamEnvelope,
  bufferPolicy: StreamBufferPolicy,
  dropPolicy: StreamDropPolicy,
): StreamBufferAppendResult => {
  if (!bufferPolicy.enabled) {
    return Object.freeze({ buffer, accepted: true });
  }
  const overLimit = buffer.events.length >= bufferPolicy.maxBufferedEvents;
  if (overLimit && canDropStreamEvent(envelope, dropPolicy)) {
    const dropped: StreamDroppedEvent = Object.freeze({
      streamId: envelope.streamId,
      executionId: envelope.executionId,
      eventId: envelope.eventId,
      sequence: envelope.sequence,
      eventType: envelope.eventType,
      eventName: envelope.eventName,
      reason: 'buffer_limit',
      required: isRequiredStreamEvent(envelope),
      safeSummary: safeSummaryFromPayload(envelope.payload),
      metadata: Object.freeze({ ...envelope.metadata }),
    });
    return Object.freeze({
      buffer: Object.freeze({
        ...buffer,
        droppedEvents: Object.freeze([...buffer.droppedEvents, dropped]),
      }),
      accepted: false,
      dropped,
    });
  }
  const nextEvents = orderStreamEvents([...buffer.events, envelope]);
  return Object.freeze({
    buffer: Object.freeze({
      ...buffer,
      events: nextEvents,
      lastSequence: Math.max(buffer.lastSequence, envelope.sequence),
    }),
    accepted: true,
  });
};
