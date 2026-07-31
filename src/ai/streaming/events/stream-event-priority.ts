import type { StreamEventType } from '../models/index.js';

export type StreamEventPriority = 1 | 2 | 3 | 4 | 5;

export const STREAM_EVENT_PRIORITY_BY_TYPE = Object.freeze({
  'stream.error': 1,
  'stream.warning': 2,
  'stream.lifecycle': 2,
  'stream.governance': 2,
  'stream.completion': 1,
  'stream.content_chunk': 3,
  'stream.progress': 4,
  'stream.observation': 4,
  'stream.metrics': 5,
  'stream.diagnostics': 4,
  'stream.report': 3,
} satisfies Readonly<Record<StreamEventType, StreamEventPriority>>);

export const streamEventPriority = (eventType: StreamEventType): StreamEventPriority =>
  STREAM_EVENT_PRIORITY_BY_TYPE[eventType];
