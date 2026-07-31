export type StreamBackpressureStrategy =
  | 'buffer'
  | 'drop_optional'
  | 'drain'
  | 'fail_stream'
  | 'signal_only';

export type StreamBackpressurePolicy = Readonly<{
  enabled: boolean;
  maxBufferedEvents: number;
  highWatermark: number;
  lowWatermark: number;
  strategy: StreamBackpressureStrategy;
  emitWarningOnBackpressure: boolean;
  emitErrorOnOverflow: boolean;
}>;

export const DEFAULT_STREAM_BACKPRESSURE_POLICY: StreamBackpressurePolicy = Object.freeze({
  enabled: true,
  maxBufferedEvents: 1000,
  highWatermark: 800,
  lowWatermark: 400,
  strategy: 'buffer',
  emitWarningOnBackpressure: true,
  emitErrorOnOverflow: true,
});

export const validateStreamBackpressurePolicy = (policy: StreamBackpressurePolicy): readonly string[] => {
  const errors: string[] = [];
  if (!Number.isInteger(policy.maxBufferedEvents) || policy.maxBufferedEvents < 0) errors.push('maxBufferedEvents must be a non-negative integer');
  if (!Number.isInteger(policy.highWatermark) || policy.highWatermark < 0) errors.push('highWatermark must be a non-negative integer');
  if (!Number.isInteger(policy.lowWatermark) || policy.lowWatermark < 0) errors.push('lowWatermark must be a non-negative integer');
  if (policy.highWatermark < policy.lowWatermark) errors.push('highWatermark must be greater than or equal to lowWatermark');
  return Object.freeze(errors);
};
