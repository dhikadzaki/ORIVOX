import type { AiConfidenceFactorName } from './confidence.types.js';

export type ConfidenceErrorCode =
  | 'CONFIDENCE_CONFIGURATION_ERROR'
  | 'INVALID_CONFIDENCE_INPUT'
  | 'INVALID_FACTOR_WEIGHT'
  | 'INVALID_FACTOR_SCORE'
  | 'INVALID_SCORE_BOUNDARY'
  | 'MISSING_GROUNDING_RESULT'
  | 'MISSING_SAFETY_RESULT'
  | 'MISSING_PARSER_METADATA'
  | 'MISSING_PROVENANCE'
  | 'CONFIDENCE_CALCULATION_FAILED'
  | 'CONFIDENCE_POLICY_VIOLATION';

export class ConfidenceError extends Error {
  readonly code: ConfidenceErrorCode;
  readonly retryable: boolean;
  readonly suggestionId?: string;
  readonly factorName?: AiConfidenceFactorName;
  readonly metadata: Readonly<Record<string, string | number | boolean>>;
  readonly cause?: Error;

  constructor(details: {
    readonly code: ConfidenceErrorCode;
    readonly message: string;
    readonly retryable?: boolean;
    readonly suggestionId?: string;
    readonly factorName?: AiConfidenceFactorName;
    readonly metadata?: Readonly<Record<string, string | number | boolean>>;
    readonly cause?: Error;
  }) {
    super(details.message);
    this.name = 'ConfidenceError';
    this.code = details.code;
    this.retryable = details.retryable ?? false;
    this.suggestionId = details.suggestionId;
    this.factorName = details.factorName;
    this.metadata = Object.freeze({ ...(details.metadata ?? {}) });
    this.cause = details.cause;
  }

  toJSON(): Record<string, unknown> {
    return {
      code: this.code,
      message: this.message,
      retryable: this.retryable,
      ...(this.suggestionId === undefined ? {} : { suggestionId: this.suggestionId }),
      ...(this.factorName === undefined ? {} : { factorName: this.factorName }),
      metadata: this.metadata,
    };
  }
}
