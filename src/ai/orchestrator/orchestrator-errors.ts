import type { AiExecutionFailure, AiExecutionStage, SafeMetadata } from './orchestrator.types.js';

export type AiOrchestratorErrorCode =
  | 'AI_EXECUTION_INPUT_INVALID'
  | 'AI_EXECUTION_CANCELLED'
  | 'AI_EXECUTION_TIMEOUT'
  | 'AI_EXECUTION_MODE_INVALID'
  | 'AI_CONTEXT_STAGE_FAILED'
  | 'AI_PROMPT_STAGE_FAILED'
  | 'AI_PREFLIGHT_REJECTED'
  | 'AI_PROVIDER_NOT_FOUND'
  | 'AI_PROVIDER_CAPABILITY_UNSUPPORTED'
  | 'AI_PROVIDER_EXECUTION_FAILED'
  | 'AI_RESPONSE_PARSE_FAILED'
  | 'AI_POSTFLIGHT_REJECTED'
  | 'AI_ENRICHMENT_STAGE_FAILED'
  | 'AI_CONFIDENCE_STAGE_FAILED'
  | 'AI_PIPELINE_STATE_INVALID'
  | 'AI_EXECUTION_FAILED';

export class AiOrchestratorError extends Error {
  readonly code: AiOrchestratorErrorCode;
  readonly stage: AiExecutionStage;
  readonly executionId?: string;
  readonly retryable: boolean;
  readonly fallbackAvailable: boolean;
  readonly metadata: SafeMetadata;
  readonly cause?: Error;

  constructor(details: {
    readonly code: AiOrchestratorErrorCode;
    readonly message: string;
    readonly stage: AiExecutionStage;
    readonly executionId?: string;
    readonly retryable?: boolean;
    readonly fallbackAvailable?: boolean;
    readonly metadata?: SafeMetadata;
    readonly cause?: Error;
  }) {
    super(details.message);
    this.name = 'AiOrchestratorError';
    this.code = details.code;
    this.stage = details.stage;
    this.executionId = details.executionId;
    this.retryable = details.retryable ?? false;
    this.fallbackAvailable = details.fallbackAvailable ?? false;
    this.metadata = Object.freeze({ ...(details.metadata ?? {}) });
    this.cause = details.cause;
  }

  toFailure(): AiExecutionFailure {
    return Object.freeze({
      code: this.code,
      message: this.message,
      stage: this.stage,
      severity: 'error' as const,
      retryable: this.retryable,
      fallbackAvailable: this.fallbackAvailable,
      metadata: this.metadata,
      ...(this.cause === undefined ? {} : { cause: this.cause }),
    });
  }
}

export const toAiOrchestratorError = (
  error: unknown,
  details: {
    readonly code: AiOrchestratorErrorCode;
    readonly message: string;
    readonly stage: AiExecutionStage;
    readonly executionId?: string;
    readonly retryable?: boolean;
    readonly fallbackAvailable?: boolean;
    readonly metadata?: SafeMetadata;
  }
): AiOrchestratorError => {
  if (error instanceof AiOrchestratorError) return error;
  return new AiOrchestratorError({
    ...details,
    cause: error instanceof Error ? error : undefined,
  });
};
