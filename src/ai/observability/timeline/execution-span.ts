import { OBSERVABILITY_EVENT_NAMES, type ObservabilityEventName } from '../events/index.js';
import { executionStatusForTerminal, isTerminalExecutionEventName } from './timeline-status.js';
import { createTimelineWarning, durationBetween, pushWarningByMode } from './timeline-validator.js';
import type { ExecutionSpan, TimelineEntry, TimelinePolicy, TimelineSafeMetadata, TimelineWarning } from './timeline.types.js';

const payloadString = (entry: TimelineEntry, key: string): string | undefined => {
  const value = entry.summary[key];
  return typeof value === 'string' ? value : undefined;
};

export const createExecutionSpan = (
  executionId: string,
  entries: readonly TimelineEntry[],
  policy: TimelinePolicy,
  warnings: TimelineWarning[]
): ExecutionSpan => {
  const start = entries.find((entry) => entry.eventName === OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED);
  const terminalEntries = entries.filter((entry) => isTerminalExecutionEventName(entry.eventName));
  const fallbackActivated = entries.some((entry) => entry.eventName === OBSERVABILITY_EVENT_NAMES.EXECUTION_FALLBACK_ACTIVATED);
  const first = entries[0];
  const last = entries[entries.length - 1];
  if (start === undefined) {
    pushWarningByMode(warnings, policy.missingStartMode, 'TIMELINE_EXECUTION_LIFECYCLE_INVALID', createTimelineWarning({
      code: 'TIMELINE_EXECUTION_START_MISSING',
      message: 'Execution start event is missing.',
      executionId,
    }));
  }
  if (terminalEntries.length === 0) {
    pushWarningByMode(warnings, policy.missingEndMode, 'TIMELINE_TERMINAL_STATE_INVALID', createTimelineWarning({
      code: 'TIMELINE_TERMINAL_EVENT_MISSING',
      message: 'Execution terminal event is missing.',
      executionId,
    }));
  }
  if (terminalEntries.length > 1) {
    for (const duplicate of terminalEntries.slice(1)) {
      pushWarningByMode(warnings, policy.duplicateEventMode, 'TIMELINE_TERMINAL_STATE_INVALID', createTimelineWarning({
        code: 'TIMELINE_TERMINAL_EVENT_DUPLICATE',
        message: 'Execution has more than one terminal event.',
        executionId,
        eventId: duplicate.eventId,
        sequence: duplicate.sequence,
      }));
    }
  }
  const terminal = terminalEntries[0];
  if (start !== undefined && terminal !== undefined && terminal.sequence < start.sequence) {
    pushWarningByMode(warnings, policy.duplicateEventMode, 'TIMELINE_TERMINAL_STATE_INVALID', createTimelineWarning({
      code: 'TIMELINE_TERMINAL_EVENT_DUPLICATE',
      message: 'Execution terminal event appears before execution start.',
      executionId,
      eventId: terminal.eventId,
      sequence: terminal.sequence,
    }));
  }
  if (terminal !== undefined) {
    for (const entry of entries.filter((candidate) => candidate.sequence > terminal.sequence)) {
      pushWarningByMode(warnings, policy.duplicateEventMode, 'TIMELINE_TERMINAL_STATE_INVALID', createTimelineWarning({
        code: 'TIMELINE_EVENT_AFTER_TERMINAL',
        message: 'Timeline contains an event after terminal execution state.',
        executionId,
        eventId: entry.eventId,
        sequence: entry.sequence,
      }));
    }
  }
  const durationMs = durationBetween(start?.timestamp, terminal?.timestamp, warnings, policy, {
    executionId,
    eventId: terminal?.eventId,
    sequence: terminal?.sequence,
  });
  let status = start === undefined || terminal === undefined
    ? 'incomplete' as const
    : executionStatusForTerminal(terminal.eventName as ObservabilityEventName, payloadString(terminal, 'status'), fallbackActivated);
  if (terminalEntries.length > 1) status = 'invalid';
  if (!policy.allowIncompleteTimeline && (start === undefined || terminal === undefined)) status = 'invalid';
  const metadata: TimelineSafeMetadata = Object.freeze({
    ...(start?.summary.mode === undefined ? {} : { mode: start.summary.mode }),
    ...(payloadString(terminal ?? entries[entries.length - 1] as TimelineEntry | undefined, 'status') === undefined ? {} : { status: payloadString(terminal ?? entries[entries.length - 1] as TimelineEntry, 'status') }),
  });
  return Object.freeze({
    executionId,
    status,
    ...(start === undefined ? {} : { startEventId: start.eventId, startedAt: start.timestamp }),
    ...(terminal === undefined ? {} : { endEventId: terminal.eventId, completedAt: terminal.timestamp, terminalEventName: terminal.eventName }),
    ...(durationMs === undefined ? {} : { durationMs }),
    ...(first === undefined ? {} : { firstSequence: first.sequence }),
    ...(last === undefined ? {} : { lastSequence: last.sequence }),
    fallbackActivated,
    warningCount: entries.filter((entry) => entry.severity === 'warning').length,
    errorCount: entries.filter((entry) => entry.severity === 'error' || entry.severity === 'critical').length,
    ...(start === undefined ? { incompleteReason: 'Execution start event is missing.' } : terminal === undefined ? { incompleteReason: 'Execution terminal event is missing.' } : {}),
    metadata,
  });
};
