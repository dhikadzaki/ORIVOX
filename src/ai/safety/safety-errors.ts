import type { SafetySeverity, SafetyStage } from './safety.types.js';

export type SafetyErrorCode =
  | 'SAFETY_CONFIGURATION_ERROR'
  | 'INPUT_TOO_LARGE'
  | 'OUTPUT_TOO_LARGE'
  | 'INJECTION_DETECTED'
  | 'UNSAFE_CONTENT'
  | 'SENSITIVE_DATA_DETECTED'
  | 'MALFORMED_OUTPUT'
  | 'GROUNDING_FAILED'
  | 'CONFLICT_DETECTED'
  | 'SAFETY_CHECK_FAILED'
  | 'SAFETY_REJECTED';

export class SafetyError extends Error {
  readonly code: SafetyErrorCode;
  readonly stage: SafetyStage;
  readonly severity?: SafetySeverity;
  readonly retryable: boolean;
  readonly metadata: Readonly<Record<string, string | number | boolean>>;
  readonly cause?: Error;

  constructor(details: {
    code: SafetyErrorCode;
    message: string;
    stage: SafetyStage;
    severity?: SafetySeverity;
    retryable?: boolean;
    metadata?: Readonly<Record<string, string | number | boolean>>;
    cause?: Error;
  }) {
    super(details.message);
    this.name = 'SafetyError';
    this.code = details.code;
    this.stage = details.stage;
    this.severity = details.severity;
    this.retryable = details.retryable ?? false;
    this.metadata = Object.freeze({ ...(details.metadata ?? {}) });
    this.cause = details.cause;
  }

  toJSON(): Record<string, unknown> {
    return {
      code: this.code,
      message: this.message,
      stage: this.stage,
      retryable: this.retryable,
      ...(this.severity === undefined ? {} : { severity: this.severity }),
      metadata: this.metadata,
    };
  }
}
