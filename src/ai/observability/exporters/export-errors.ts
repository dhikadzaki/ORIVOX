import { safeReportErrorMessage } from '../reports/index.js';
import type { ExecutionReportSectionId, ReportSafeMetadata } from '../reports/index.js';
import type { ExecutionReportExportExecutionId, ExecutionReportExportFormat } from './export.types.js';

export type ExecutionReportExportErrorCode =
  | 'EXPORT_CONFIGURATION_ERROR'
  | 'EXPORT_INPUT_INVALID'
  | 'EXPORT_REPORT_REQUIRED'
  | 'EXPORT_REPORT_INVALID'
  | 'EXPORT_FORMAT_REQUIRED'
  | 'EXPORT_FORMAT_UNSUPPORTED'
  | 'EXPORT_POLICY_INVALID'
  | 'EXPORT_EXPORTER_NOT_FOUND'
  | 'EXPORT_TRANSFORMATION_FAILED'
  | 'EXPORT_SERIALIZATION_FAILED'
  | 'EXPORT_VALIDATION_FAILED'
  | 'EXPORT_CONTENT_LIMIT_EXCEEDED'
  | 'EXPORT_SANITIZATION_FAILED'
  | 'EXPORT_INTERNAL_INVARIANT_FAILED'
  | 'EXPORT_BUILD_FAILED';

export class ExecutionReportExportError extends Error {
  readonly code: ExecutionReportExportErrorCode;
  readonly format?: ExecutionReportExportFormat;
  readonly reportId?: string;
  readonly executionId?: ExecutionReportExportExecutionId;
  readonly sectionId?: ExecutionReportSectionId;
  readonly retryable: boolean;
  readonly metadata: ReportSafeMetadata;
  readonly cause?: Error;

  constructor(details: {
    readonly code: ExecutionReportExportErrorCode;
    readonly message: string;
    readonly format?: ExecutionReportExportFormat;
    readonly reportId?: string;
    readonly executionId?: ExecutionReportExportExecutionId;
    readonly sectionId?: ExecutionReportSectionId;
    readonly retryable?: boolean;
    readonly metadata?: ReportSafeMetadata;
    readonly cause?: Error;
  }) {
    super(safeReportErrorMessage(details.message));
    this.name = 'ExecutionReportExportError';
    this.code = details.code;
    this.format = details.format;
    this.reportId = details.reportId;
    this.executionId = details.executionId;
    this.sectionId = details.sectionId;
    this.retryable = details.retryable ?? false;
    this.metadata = Object.freeze({ ...(details.metadata ?? {}) });
    this.cause = details.cause;
  }
}

export const toExecutionReportExportError = (
  error: unknown,
  details: {
    readonly code: ExecutionReportExportErrorCode;
    readonly message: string;
    readonly format?: ExecutionReportExportFormat;
    readonly reportId?: string;
    readonly executionId?: ExecutionReportExportExecutionId;
    readonly sectionId?: ExecutionReportSectionId;
    readonly metadata?: ReportSafeMetadata;
  }
): ExecutionReportExportError => {
  if (error instanceof ExecutionReportExportError) return error;
  return new ExecutionReportExportError({
    ...details,
    message: safeReportErrorMessage(error instanceof Error ? error.message : details.message),
    cause: error instanceof Error ? error : undefined,
  });
};
