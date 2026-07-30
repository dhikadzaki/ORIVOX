export type StreamDeliveryMode = 'live' | 'replay' | 'snapshot' | 'test';

export const STREAM_DELIVERY_MODES = Object.freeze([
  'live',
  'replay',
  'snapshot',
  'test',
] as const satisfies readonly StreamDeliveryMode[]);

export const isStreamDeliveryMode = (value: unknown): value is StreamDeliveryMode =>
  typeof value === 'string' && STREAM_DELIVERY_MODES.includes(value as StreamDeliveryMode);
