import type { ExecutionId } from '../timeline/index.js';
import type { DiagnosticCategory, DiagnosticSafeMetadata } from './diagnostics.types.js';

export type DiagnosticErrorCode =
  | 'DIAGNOSTICS_CONFIGURATION_ERROR'
  | 'DIAGNOSTICS_INPUT_INVALID'
  | 'DIAGNOSTICS_TIMELINE_REQUIRED'
  | 'DIAGNOSTICS_METRICS_REQUIRED'
  | 'DIAGNOSTICS_EXECUTION_ID_MISMATCH'
  | 'DIAGNOSTICS_TIMELINE_INVALID'
  | 'DIAGNOSTICS_METRICS_INVALID'
  | 'DIAGNOSTICS_METRICS_PARTIAL'
  | 'DIAGNOSTICS_METRICS_UNAVAILABLE'
  | 'DIAGNOSTICS_SOURCE_INCONSISTENT'
  | 'DIAGNOSTICS_RULE_INVALID'
  | 'DIAGNOSTICS_VALIDATION_FAILED'
  | 'DIAGNOSTICS_BUILD_FAILED';

export class DiagnosticError extends Error {
  readonly code: DiagnosticErrorCode;
  readonly executionId?: ExecutionId;
  readonly category?: DiagnosticCategory;
  readonly diagnosticId?: string;
  readonly retryable: boolean;
  readonly metadata: DiagnosticSafeMetadata;
  readonly cause?: Error;

  constructor(details: {
    readonly code: DiagnosticErrorCode;
    readonly message: string;
    readonly executionId?: ExecutionId;
    readonly category?: DiagnosticCategory;
    readonly diagnosticId?: string;
    readonly retryable?: boolean;
    readonly metadata?: DiagnosticSafeMetadata;
    readonly cause?: Error;
  }) {
    super(details.message);
    this.name = 'DiagnosticError';
    this.code = details.code;
    this.executionId = details.executionId;
    this.category = details.category;
    this.diagnosticId = details.diagnosticId;
    this.retryable = details.retryable ?? false;
    this.metadata = Object.freeze({ ...(details.metadata ?? {}) });
    this.cause = details.cause;
  }
}

export const toDiagnosticError = (
  error: unknown,
  details: { readonly code: DiagnosticErrorCode; readonly message: string; readonly executionId?: ExecutionId; readonly metadata?: DiagnosticSafeMetadata }
): DiagnosticError => {
  if (error instanceof DiagnosticError) return error;
  return new DiagnosticError({
    ...details,
    cause: error instanceof Error ? error : undefined,
  });
};
