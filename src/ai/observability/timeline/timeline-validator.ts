import type { TimelinePolicy, TimelinePolicyMode, TimelineTimestamp, TimelineWarning } from './timeline.types.js';
import { TimelineError, type TimelineErrorCode } from './timeline-errors.js';

export const createTimelineWarning = (details: TimelineWarning): TimelineWarning => Object.freeze(details);

const throwForMode = (mode: TimelinePolicyMode, errorCode: TimelineErrorCode, warning: TimelineWarning): void => {
  if (mode === 'reject') {
    throw new TimelineError({
      code: errorCode,
      message: warning.message,
      executionId: warning.executionId,
      eventId: warning.eventId,
      stageId: warning.stageId,
      sequence: warning.sequence,
      metadata: warning.metadata,
    });
  }
};

export const pushWarningByMode = (
  warnings: TimelineWarning[],
  mode: TimelinePolicyMode,
  errorCode: TimelineErrorCode,
  warning: TimelineWarning
): void => {
  throwForMode(mode, errorCode, warning);
  if (mode === 'warn') warnings.push(warning);
};

export const parseTimelineTimestamp = (
  timestamp: TimelineTimestamp,
  warnings: TimelineWarning[],
  policy: TimelinePolicy,
  details: { readonly executionId?: string; readonly eventId?: string; readonly sequence?: number }
): number | undefined => {
  const parsed = Date.parse(timestamp);
  if (!Number.isFinite(parsed)) {
    pushWarningByMode(warnings, policy.timestampValidationMode, 'TIMELINE_TIMESTAMP_INVALID', createTimelineWarning({
      code: 'TIMELINE_TIMESTAMP_INVALID',
      message: 'Timeline event timestamp is invalid.',
      executionId: details.executionId,
      eventId: details.eventId,
      sequence: details.sequence,
    }));
    return undefined;
  }
  return parsed;
};

export const durationBetween = (
  startedAt: TimelineTimestamp | undefined,
  completedAt: TimelineTimestamp | undefined,
  warnings: TimelineWarning[],
  policy: TimelinePolicy,
  details: { readonly executionId?: string; readonly eventId?: string; readonly stageId?: string; readonly sequence?: number }
): number | undefined => {
  if (startedAt === undefined || completedAt === undefined) return undefined;
  const startMs = parseTimelineTimestamp(startedAt, warnings, policy, details);
  const endMs = parseTimelineTimestamp(completedAt, warnings, policy, details);
  if (startMs === undefined || endMs === undefined) return undefined;
  const durationMs = endMs - startMs;
  if (!Number.isFinite(durationMs) || durationMs < 0) {
    pushWarningByMode(warnings, policy.negativeDurationMode, 'TIMELINE_DURATION_INVALID', createTimelineWarning({
      code: 'TIMELINE_NEGATIVE_DURATION',
      message: 'Timeline duration is negative or invalid.',
      executionId: details.executionId,
      eventId: details.eventId,
      stageId: details.stageId,
      sequence: details.sequence,
    }));
    return undefined;
  }
  return durationMs;
};
