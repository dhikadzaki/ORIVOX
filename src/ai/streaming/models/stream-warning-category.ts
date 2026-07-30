export type StreamWarningCategory =
  | 'validation'
  | 'security'
  | 'serialization'
  | 'lifecycle'
  | 'backpressure'
  | 'recovery'
  | 'visibility'
  | 'transport_boundary'
  | 'governance'
  | 'observability';

export const STREAM_WARNING_CATEGORIES = Object.freeze([
  'validation',
  'security',
  'serialization',
  'lifecycle',
  'backpressure',
  'recovery',
  'visibility',
  'transport_boundary',
  'governance',
  'observability',
] as const satisfies readonly StreamWarningCategory[]);
