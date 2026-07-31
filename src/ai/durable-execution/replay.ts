import { checksumPayload } from './checksum.js';
import { createDurableExecutionError, createDurableExecutionMetadata, type DurableExecutionEvent, type DurableExecutionResult, type DurableExecutionState, type ExecutionCheckpoint } from './models.js';

export type DurableReplayResult = DurableExecutionResult<DurableExecutionState> & Readonly<{
  replayedEvents: readonly DurableExecutionEvent[];
}>;

export const verifyCheckpoint = (checkpoint: ExecutionCheckpoint): boolean =>
  checkpoint.checksum === checksumPayload(checkpoint.payload);

export const replayDurableExecution = (
  state: DurableExecutionState,
  events: readonly DurableExecutionEvent[] = state.events,
): DurableReplayResult => {
  const orderedEvents = Object.freeze([...events].sort((left, right) => left.sequence - right.sequence));
  let nextStatus = state.status;
  for (const event of orderedEvents) nextStatus = event.status;
  const replayed: DurableExecutionState = Object.freeze({
    ...state,
    status: nextStatus,
    events: orderedEvents,
    metadata: createDurableExecutionMetadata({ ...state.metadata, replayed: true }),
  });
  return Object.freeze({
    ok: true,
    value: replayed,
    state: replayed,
    replayedEvents: orderedEvents,
    warnings: Object.freeze([]),
    errors: Object.freeze([]),
    metadata: Object.freeze({ replayedEvents: orderedEvents.length }),
  });
};

export const recoverDurableExecutionFromCheckpoint = (
  state: DurableExecutionState,
  checkpoint: ExecutionCheckpoint | undefined = state.checkpoints.at(-1),
): DurableExecutionResult<ExecutionCheckpoint> => {
  if (checkpoint === undefined) return Object.freeze({ ok: false, warnings: Object.freeze([]), errors: Object.freeze([createDurableExecutionError('WORKFLOW_CHECKPOINT_NOT_FOUND', 'Checkpoint was not found.')]), metadata: Object.freeze({}) });
  if (!verifyCheckpoint(checkpoint)) return Object.freeze({ ok: false, warnings: Object.freeze([]), errors: Object.freeze([createDurableExecutionError('WORKFLOW_CHECKPOINT_CORRUPTED', 'Checkpoint checksum does not match payload.')]), metadata: Object.freeze({ checkpointId: checkpoint.checkpointId }) });
  return Object.freeze({ ok: true, value: checkpoint, warnings: Object.freeze([]), errors: Object.freeze([]), metadata: Object.freeze({ checkpointId: checkpoint.checkpointId }) });
};
