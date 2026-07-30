import { createStreamEnvelope, type StreamEnvelope, type StreamEnvelopeInput, type StreamPayload } from '../models/index.js';
import { validateStreamEvent } from './stream-event-validator.js';

export const createValidatedStreamEvent = <TPayload extends StreamPayload>(
  input: StreamEnvelopeInput<TPayload>,
): StreamEnvelope<TPayload> => {
  const envelope = createStreamEnvelope(input);
  const validation = validateStreamEvent(envelope);
  if (!validation.valid) {
    throw new Error(`Invalid stream event: ${validation.errors.join('; ')}`);
  }
  return envelope;
};

export const orderStreamEvents = <TEnvelope extends StreamEnvelope>(events: readonly TEnvelope[]): readonly TEnvelope[] =>
  Object.freeze([...events].sort((left, right) => left.sequence - right.sequence || left.eventId.localeCompare(right.eventId)));
