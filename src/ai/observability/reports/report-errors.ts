import type { ExecutionId } from '../timeline/index.js';
import type { ExecutionReportSectionId, ReportSafeMetadata } from './report.types.js';

export type ExecutionReportErrorCode =
  | 'REPORT_CONFIGURATION_ERROR'
  | 'REPORT_INPUT_INVALID'
  | 'REPORT_SOURCE_REQUIRED'
  | 'REPORT_TIMELINE_REQUIRED'
  | 'REPORT_METRICS_REQUIRED'
  | 'REPORT_DIAGNOSTICS_REQUIRED'
  | 'REPORT_EXECUTION_MISMATCH'
  | 'REPORT_EXECUTION_ID_MISMATCH'
  | 'REPORT_SCHEMA_INCOMPATIBLE'
  | 'REPORT_SOURCE_INVALID'
  | 'REPORT_POLICY_INVALID'
  | 'REPORT_SECTION_INVALID'
  | 'REPORT_LIMIT_EXCEEDED'
  | 'REPORT_VALIDATION_FAILED'
  | 'REPORT_SERIALIZATION_FAILED'
  | 'REPORT_SANITIZATION_FAILED'
  | 'REPORT_BUILD_FAILED';

export class ExecutionReportError extends Error {
  readonly code: ExecutionReportErrorCode;
  readonly executionId?: ExecutionId;
  readonly sectionId?: ExecutionReportSectionId;
  readonly retryable: boolean;
  readonly metadata: ReportSafeMetadata;
  readonly cause?: Error;

  constructor(details: {
    readonly code: ExecutionReportErrorCode;
    readonly message: string;
    readonly executionId?: ExecutionId;
    readonly sectionId?: ExecutionReportSectionId;
    readonly retryable?: boolean;
    readonly metadata?: ReportSafeMetadata;
    readonly cause?: Error;
  }) {
    super(details.message);
    this.name = 'ExecutionReportError';
    this.code = details.code;
    this.executionId = details.executionId;
    this.sectionId = details.sectionId;
    this.retryable = details.retryable ?? false;
    this.metadata = Object.freeze({ ...(details.metadata ?? {}) });
    this.cause = details.cause;
  }
}

export const toExecutionReportError = (
  error: unknown,
  details: { readonly code: ExecutionReportErrorCode; readonly message: string; readonly executionId?: ExecutionId; readonly sectionId?: ExecutionReportSectionId; readonly metadata?: ReportSafeMetadata }
): ExecutionReportError => {
  if (error instanceof ExecutionReportError) return error;
  return new ExecutionReportError({
    ...details,
    message: safeReportErrorMessage(error instanceof Error ? error.message : details.message),
    cause: error instanceof Error ? error : undefined,
  });
};

export const safeReportErrorMessage = (error: unknown): string => {
  const message = error instanceof Error ? error.message : String(error);
  return message
    .replace(/(api[_-]?key|access[_-]?token|refresh[_-]?token|authorization|password|secret|credential|cookie|rawPrompt|rawResponse|chainOfThought|reasoningTrace)=\S+/giu, '$1=[REDACTED]')
    .replace(/\/home\/[^\s"']+/giu, '[REDACTED_PATH]')
    .replace(/\/Users\/[^\s"']+/giu, '[REDACTED_PATH]')
    .replace(/[A-Z]:\\[^\s"']+/gu, '[REDACTED_PATH]');
};
