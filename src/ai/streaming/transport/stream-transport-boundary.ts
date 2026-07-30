import type { StreamConsumerVisibility, StreamEnvelope, StreamJsonRecord } from '../models/index.js';
import { visibilityRank } from '../models/index.js';

export type StreamTransportBoundary = Readonly<{
  transportAgnostic: true;
  implementsWebSocket: false;
  implementsSse: false;
  implementsHttp: false;
  implementsAuthentication: false;
  implementsAuthorization: false;
}>;

export const STREAM_TRANSPORT_BOUNDARY: StreamTransportBoundary = Object.freeze({
  transportAgnostic: true,
  implementsWebSocket: false,
  implementsSse: false,
  implementsHttp: false,
  implementsAuthentication: false,
  implementsAuthorization: false,
});

const safeSummaryFromPayload = (payload: unknown): string => {
  if (payload !== null && typeof payload === 'object' && 'safeSummary' in payload) {
    const summary = (payload as Readonly<{ safeSummary?: unknown }>).safeSummary;
    if (typeof summary === 'string' && summary.trim().length > 0) return summary;
  }
  return 'Stream event redacted.';
};

export const canDeliverEnvelope = (
  envelope: StreamEnvelope,
  consumerVisibility: StreamConsumerVisibility,
): boolean => {
  if (envelope.visibility === 'hidden' || consumerVisibility === 'hidden') return false;
  return visibilityRank(consumerVisibility) >= visibilityRank(envelope.visibility);
};

export const redactStreamEnvelope = (envelope: StreamEnvelope): StreamEnvelope<StreamJsonRecord> => Object.freeze({
  ...envelope,
  visibility: 'redacted',
  payload: Object.freeze({
    redacted: true,
    safeSummary: safeSummaryFromPayload(envelope.payload),
  }),
  metadata: Object.freeze({ ...envelope.metadata, redacted: true }),
});

export const filterEnvelopeForVisibility = (
  envelope: StreamEnvelope,
  consumerVisibility: StreamConsumerVisibility,
): StreamEnvelope | undefined => {
  if (canDeliverEnvelope(envelope, consumerVisibility)) return envelope;
  if (envelope.visibility !== 'hidden' && consumerVisibility === 'redacted') return redactStreamEnvelope(envelope);
  return undefined;
};
