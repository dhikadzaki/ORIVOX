import type { StreamBackpressureSignal } from '../backpressure/index.js';
import type { StreamBuffer, StreamDroppedEvent } from '../buffer/index.js';
import type { StreamEnvelope, StreamErrorPayload, StreamStatus, StreamWarningPayload } from '../models/index.js';
import type { StreamControllerState } from './stream-controller-state.js';

export type StreamControllerResult = Readonly<{
  streamId: string;
  executionId: string;
  status: StreamStatus;
  emittedEvents: readonly StreamEnvelope[];
  bufferedEvents: readonly StreamEnvelope[];
  droppedEvents: readonly StreamDroppedEvent[];
  warnings: readonly StreamWarningPayload[];
  errors: readonly StreamErrorPayload[];
  completionEvent?: StreamEnvelope;
  backpressureSignal: StreamBackpressureSignal;
  buffer: StreamBuffer;
  state: StreamControllerState;
}>;
