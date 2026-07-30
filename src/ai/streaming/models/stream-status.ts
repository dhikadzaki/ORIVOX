export type StreamStatus =
  | 'created'
  | 'open'
  | 'active'
  | 'draining'
  | 'completed'
  | 'failed'
  | 'closed';

export const STREAM_STATUSES = Object.freeze([
  'created',
  'open',
  'active',
  'draining',
  'completed',
  'failed',
  'closed',
] as const satisfies readonly StreamStatus[]);

export const TERMINAL_STREAM_STATUSES = Object.freeze([
  'completed',
  'failed',
  'closed',
] as const satisfies readonly StreamStatus[]);

export const isStreamStatus = (value: unknown): value is StreamStatus =>
  typeof value === 'string' && STREAM_STATUSES.includes(value as StreamStatus);

export const isTerminalStreamStatus = (status: StreamStatus): boolean =>
  TERMINAL_STREAM_STATUSES.includes(status as (typeof TERMINAL_STREAM_STATUSES)[number]);
