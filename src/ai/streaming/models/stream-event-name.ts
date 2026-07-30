export type StreamEventName =
  | 'stream.created'
  | 'stream.opened'
  | 'stream.activated'
  | 'stream.draining'
  | 'stream.completed'
  | 'stream.failed'
  | 'stream.closed'
  | 'execution.progress.updated'
  | 'execution.stage.started'
  | 'execution.stage.completed'
  | 'execution.stage.failed'
  | 'content.chunk.created'
  | 'content.chunk.completed'
  | 'observation.timeline.updated'
  | 'metrics.snapshot.available'
  | 'diagnostics.finding.available'
  | 'report.ready'
  | 'governance.snapshot.available'
  | 'governance.decision.available'
  | 'stream.warning'
  | 'stream.error'
  | 'stream.heartbeat'
  | 'stream.noop';

export const STREAM_EVENT_NAMES = Object.freeze([
  'stream.created',
  'stream.opened',
  'stream.activated',
  'stream.draining',
  'stream.completed',
  'stream.failed',
  'stream.closed',
  'execution.progress.updated',
  'execution.stage.started',
  'execution.stage.completed',
  'execution.stage.failed',
  'content.chunk.created',
  'content.chunk.completed',
  'observation.timeline.updated',
  'metrics.snapshot.available',
  'diagnostics.finding.available',
  'report.ready',
  'governance.snapshot.available',
  'governance.decision.available',
  'stream.warning',
  'stream.error',
  'stream.heartbeat',
  'stream.noop',
] as const satisfies readonly StreamEventName[]);

export const isStreamEventName = (value: unknown): value is StreamEventName =>
  typeof value === 'string' && STREAM_EVENT_NAMES.includes(value as StreamEventName);
