import type { EventMetadata, ExecutionId } from './event.types.js';
import type { ObservabilityEventName } from './event-names.js';

export type EventSystemErrorCode =
  | 'EVENT_CONFIGURATION_ERROR'
  | 'EVENT_NAME_UNKNOWN'
  | 'EVENT_VERSION_UNSUPPORTED'
  | 'EVENT_VALIDATION_FAILED'
  | 'EVENT_PAYLOAD_INVALID'
  | 'EVENT_METADATA_INVALID'
  | 'EVENT_SIZE_LIMIT_EXCEEDED'
  | 'EVENT_SEQUENCE_INVALID'
  | 'EVENT_SEQUENCE_DUPLICATE'
  | 'EVENT_SCOPE_CLOSED'
  | 'EVENT_SUBSCRIBER_DUPLICATE'
  | 'EVENT_SUBSCRIBER_FAILED'
  | 'EVENT_COLLECTION_LIMIT_REACHED'
  | 'EVENT_PUBLICATION_FAILED';

export class EventSystemError extends Error {
  readonly code: EventSystemErrorCode;
  readonly eventName?: ObservabilityEventName;
  readonly executionId?: ExecutionId;
  readonly subscriberId?: string;
  readonly retryable: boolean;
  readonly metadata: EventMetadata;
  readonly cause?: Error;

  constructor(details: {
    readonly code: EventSystemErrorCode;
    readonly message: string;
    readonly eventName?: ObservabilityEventName;
    readonly executionId?: ExecutionId;
    readonly subscriberId?: string;
    readonly retryable?: boolean;
    readonly metadata?: EventMetadata;
    readonly cause?: Error;
  }) {
    super(details.message);
    this.name = 'EventSystemError';
    this.code = details.code;
    this.eventName = details.eventName;
    this.executionId = details.executionId;
    this.subscriberId = details.subscriberId;
    this.retryable = details.retryable ?? false;
    this.metadata = Object.freeze({ ...(details.metadata ?? {}) });
    this.cause = details.cause;
  }
}

export const safeErrorMessage = (error: unknown): string => {
  const message = error instanceof Error ? error.message : String(error);
  return message.replace(/(api[_-]?key|token|authorization|password|secret|credential)=\S+/giu, '$1=[REDACTED]');
};
