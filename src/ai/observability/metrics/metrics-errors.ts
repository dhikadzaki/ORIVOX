import type { ExecutionId, TimelineSafeMetadata } from '../timeline/index.js';

export type MetricsErrorCode =
  | 'METRICS_CONFIGURATION_ERROR'
  | 'METRICS_INPUT_INVALID'
  | 'METRICS_TIMELINE_REQUIRED'
  | 'METRICS_TIMELINE_INVALID'
  | 'METRICS_EXECUTION_ID_MISMATCH'
  | 'METRICS_MULTIPLE_EXECUTIONS_PROVIDED'
  | 'METRICS_POLICY_INVALID'
  | 'METRICS_SOURCE_INCONSISTENT'
  | 'METRICS_DURATION_INVALID'
  | 'METRICS_STAGE_INVALID'
  | 'METRICS_PROVIDER_DATA_INVALID'
  | 'METRICS_TOKEN_USAGE_INVALID'
  | 'METRICS_SAFETY_DATA_INVALID'
  | 'METRICS_CONFIDENCE_DATA_INVALID'
  | 'METRICS_RETRY_DATA_INVALID'
  | 'METRICS_FALLBACK_DATA_INVALID'
  | 'METRICS_EVENT_EXECUTION_MISMATCH'
  | 'METRICS_LIMIT_EXCEEDED'
  | 'METRICS_VALIDATION_FAILED'
  | 'METRICS_SERIALIZATION_UNSAFE'
  | 'METRICS_BUILD_FAILED';

export class MetricsError extends Error {
  readonly code: MetricsErrorCode;
  readonly executionId?: ExecutionId;
  readonly category?: string;
  readonly stageId?: string;
  readonly eventId?: string;
  readonly retryable: boolean;
  readonly metadata: TimelineSafeMetadata;
  readonly cause?: Error;

  constructor(details: {
    readonly code: MetricsErrorCode;
    readonly message: string;
    readonly executionId?: ExecutionId;
    readonly category?: string;
    readonly stageId?: string;
    readonly eventId?: string;
    readonly retryable?: boolean;
    readonly metadata?: TimelineSafeMetadata;
    readonly cause?: Error;
  }) {
    super(details.message);
    this.name = 'MetricsError';
    this.code = details.code;
    this.executionId = details.executionId;
    this.category = details.category;
    this.stageId = details.stageId;
    this.eventId = details.eventId;
    this.retryable = details.retryable ?? false;
    this.metadata = Object.freeze({ ...(details.metadata ?? {}) });
    this.cause = details.cause;
  }
}

export const toMetricsError = (
  error: unknown,
  details: { readonly code: MetricsErrorCode; readonly message: string; readonly executionId?: ExecutionId; readonly metadata?: TimelineSafeMetadata }
): MetricsError => {
  if (error instanceof MetricsError) return error;
  return new MetricsError({
    ...details,
    cause: error instanceof Error ? error : undefined,
  });
};
