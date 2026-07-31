import type { StreamConsumerVisibility, StreamDeliveryMode, StreamEnvelope } from '../models/index.js';

export type StreamTransportDeliveryRequest = Readonly<{
  adapterId: string;
  streamId: string;
  executionId: string;
  deliveryMode: StreamDeliveryMode;
  consumerVisibility: StreamConsumerVisibility;
  envelopes: readonly StreamEnvelope[];
}>;

export type StreamTransportDeliveryResult = Readonly<{
  adapterId: string;
  accepted: number;
  delivered: number;
  rejected: number;
  warnings: readonly string[];
  errors: readonly string[];
}>;

export type StreamTransportAdapterContract = Readonly<{
  adapterId: string;
  kind: 'contract_only';
  deliver(request: StreamTransportDeliveryRequest): StreamTransportDeliveryResult | Promise<StreamTransportDeliveryResult>;
}>;
