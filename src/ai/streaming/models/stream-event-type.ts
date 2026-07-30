export type StreamEventType =
  | 'stream.lifecycle'
  | 'stream.progress'
  | 'stream.content_chunk'
  | 'stream.observation'
  | 'stream.metrics'
  | 'stream.diagnostics'
  | 'stream.report'
  | 'stream.governance'
  | 'stream.warning'
  | 'stream.error'
  | 'stream.completion';

export const STREAM_EVENT_TYPES = Object.freeze([
  'stream.lifecycle',
  'stream.progress',
  'stream.content_chunk',
  'stream.observation',
  'stream.metrics',
  'stream.diagnostics',
  'stream.report',
  'stream.governance',
  'stream.warning',
  'stream.error',
  'stream.completion',
] as const satisfies readonly StreamEventType[]);

export const isStreamEventType = (value: unknown): value is StreamEventType =>
  typeof value === 'string' && STREAM_EVENT_TYPES.includes(value as StreamEventType);
