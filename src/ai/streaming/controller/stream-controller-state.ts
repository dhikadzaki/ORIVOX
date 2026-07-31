import type { StreamBuffer } from '../buffer/index.js';
import type { StreamStatus } from '../models/index.js';

export type StreamControllerState = Readonly<{
  streamId: string;
  executionId: string;
  status: StreamStatus;
  lastSequence: number;
  buffer: StreamBuffer;
}>;
