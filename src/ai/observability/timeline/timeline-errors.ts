import type { ExecutionId, TimelineSafeMetadata, TimelineSequence } from './timeline.types.js';

export type TimelineErrorCode =
  | 'TIMELINE_CONFIGURATION_ERROR'
  | 'TIMELINE_INPUT_INVALID'
  | 'TIMELINE_EVENT_COLLECTION_EMPTY'
  | 'TIMELINE_EXECUTION_NOT_FOUND'
  | 'TIMELINE_MULTIPLE_EXECUTIONS_PROVIDED'
  | 'TIMELINE_SEQUENCE_INVALID'
  | 'TIMELINE_SEQUENCE_DUPLICATE'
  | 'TIMELINE_TIMESTAMP_INVALID'
  | 'TIMELINE_DURATION_INVALID'
  | 'TIMELINE_EXECUTION_LIFECYCLE_INVALID'
  | 'TIMELINE_STAGE_LIFECYCLE_INVALID'
  | 'TIMELINE_TERMINAL_STATE_INVALID'
  | 'TIMELINE_LIMIT_EXCEEDED'
  | 'TIMELINE_BUILD_FAILED';

export class TimelineError extends Error {
  readonly code: TimelineErrorCode;
  readonly executionId?: ExecutionId;
  readonly eventId?: string;
  readonly stageId?: string;
  readonly sequence?: TimelineSequence;
  readonly retryable: boolean;
  readonly metadata: TimelineSafeMetadata;
  readonly cause?: Error;

  constructor(details: {
    readonly code: TimelineErrorCode;
    readonly message: string;
    readonly executionId?: ExecutionId;
    readonly eventId?: string;
    readonly stageId?: string;
    readonly sequence?: TimelineSequence;
    readonly retryable?: boolean;
    readonly metadata?: TimelineSafeMetadata;
    readonly cause?: Error;
  }) {
    super(details.message);
    this.name = 'TimelineError';
    this.code = details.code;
    this.executionId = details.executionId;
    this.eventId = details.eventId;
    this.stageId = details.stageId;
    this.sequence = details.sequence;
    this.retryable = details.retryable ?? false;
    this.metadata = Object.freeze({ ...(details.metadata ?? {}) });
    this.cause = details.cause;
  }
}

export const toTimelineError = (
  error: unknown,
  details: {
    readonly code: TimelineErrorCode;
    readonly message: string;
    readonly executionId?: ExecutionId;
    readonly eventId?: string;
    readonly stageId?: string;
    readonly sequence?: TimelineSequence;
    readonly metadata?: TimelineSafeMetadata;
  }
): TimelineError => {
  if (error instanceof TimelineError) return error;
  return new TimelineError({
    ...details,
    cause: error instanceof Error ? error : undefined,
  });
};
