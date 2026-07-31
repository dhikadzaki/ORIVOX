export type StreamErrorCategory =
  | 'validation'
  | 'security'
  | 'serialization'
  | 'lifecycle'
  | 'backpressure'
  | 'recovery'
  | 'transport_boundary'
  | 'unknown';

export const STREAM_ERROR_CATEGORIES = Object.freeze([
  'validation',
  'security',
  'serialization',
  'lifecycle',
  'backpressure',
  'recovery',
  'transport_boundary',
  'unknown',
] as const satisfies readonly StreamErrorCategory[]);
