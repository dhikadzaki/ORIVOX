import type { ObservabilityEvent } from '../events/index.js';
import { TimelineError } from './timeline-errors.js';
import type { TimelinePolicy, TimelineWarning } from './timeline.types.js';

export interface CorrelatedEvents {
  readonly executionId: string;
  readonly events: readonly ObservabilityEvent[];
  readonly warnings: readonly TimelineWarning[];
}

const warning = (details: TimelineWarning): TimelineWarning => Object.freeze(details);

export const correlateEvents = (
  events: readonly ObservabilityEvent[],
  policy: TimelinePolicy,
  executionId?: string
): CorrelatedEvents => {
  if (!Array.isArray(events)) {
    throw new TimelineError({ code: 'TIMELINE_INPUT_INVALID', message: 'Timeline events must be an array.' });
  }
  if (events.length === 0) {
    throw new TimelineError({ code: 'TIMELINE_EVENT_COLLECTION_EMPTY', message: 'Timeline event collection is empty.' });
  }
  const ids = new Set(events.map((event) => event.executionId));
  const selectedId = executionId ?? [...ids][0];
  if (selectedId === undefined || selectedId.length === 0) {
    throw new TimelineError({ code: 'TIMELINE_EXECUTION_NOT_FOUND', message: 'Execution ID could not be resolved.' });
  }
  if (executionId === undefined && ids.size > 1) {
    throw new TimelineError({ code: 'TIMELINE_MULTIPLE_EXECUTIONS_PROVIDED', message: 'Timeline build requires events from one execution.' });
  }
  const selected = events.filter((event) => event.executionId === selectedId);
  if (selected.length === 0) {
    throw new TimelineError({ code: 'TIMELINE_EXECUTION_NOT_FOUND', message: 'No events found for execution.', executionId: selectedId });
  }
  if (selected.length > policy.maximumEntries) {
    throw new TimelineError({ code: 'TIMELINE_LIMIT_EXCEEDED', message: 'Timeline entry limit exceeded.', executionId: selectedId, metadata: { maximumEntries: policy.maximumEntries } });
  }
  const warnings: TimelineWarning[] = [];
  const sequences = new Map<number, string>();
  for (const event of selected) {
    const previous = sequences.get(event.sequence);
    if (previous !== undefined) {
      const duplicate = warning({
        code: 'TIMELINE_SEQUENCE_DUPLICATE',
        message: 'Duplicate event sequence in execution timeline.',
        executionId: selectedId,
        eventId: event.id,
        sequence: event.sequence,
        metadata: { previousEventId: previous },
      });
      if (policy.strictSequenceValidation || policy.duplicateEventMode === 'reject') {
        throw new TimelineError({ code: 'TIMELINE_SEQUENCE_DUPLICATE', message: duplicate.message, executionId: selectedId, eventId: event.id, sequence: event.sequence });
      }
      if (policy.duplicateEventMode === 'warn') warnings.push(duplicate);
    }
    sequences.set(event.sequence, event.id);
  }
  const sorted = Object.freeze([...selected].sort((left, right) => left.sequence === right.sequence ? left.id.localeCompare(right.id) : left.sequence - right.sequence));
  for (let index = 1; index < sorted.length; index += 1) {
    const previous = sorted[index - 1];
    const current = sorted[index];
    if (previous !== undefined && current !== undefined && current.sequence > previous.sequence + 1) {
      warnings.push(warning({
        code: 'TIMELINE_SEQUENCE_GAP',
        message: 'Timeline event sequence has a gap.',
        executionId: selectedId,
        eventId: current.id,
        sequence: current.sequence,
        metadata: { previousSequence: previous.sequence },
      }));
    }
  }
  return Object.freeze({ executionId: selectedId, events: sorted, warnings: Object.freeze(warnings) });
};
