export type AiErrorCode =
  | 'NOT_CONFIGURED'
  | 'UNAVAILABLE'
  | 'INVALID_REQUEST'
  | 'AUTHENTICATION_FAILED'
  | 'PERMISSION_DENIED'
  | 'MODEL_NOT_FOUND'
  | 'RATE_LIMITED'
  | 'TIMEOUT'
  | 'NETWORK_ERROR'
  | 'PROVIDER_ERROR'
  | 'INVALID_RESPONSE'
  | 'CANCELLED'
  | 'UNSUPPORTED_CAPABILITY'
  | 'CONFIGURATION_ERROR';

const RETRYABLE_CODES = new Set<AiErrorCode>([
  'TIMEOUT',
  'RATE_LIMITED',
  'NETWORK_ERROR',
  'PROVIDER_ERROR',
]);

export class AiProviderError extends Error {
  readonly code: AiErrorCode;
  readonly provider: string;
  readonly model?: string;
  readonly retryable: boolean;
  readonly cause?: Error;
  readonly statusCode?: number;

  constructor(details: {
    code: AiErrorCode;
    provider: string;
    message: string;
    model?: string;
    retryable?: boolean;
    cause?: Error;
    statusCode?: number;
  }) {
    super(details.message);
    this.name = 'AiProviderError';
    this.code = details.code;
    this.provider = details.provider;
    this.model = details.model;
    this.retryable = details.retryable ?? RETRYABLE_CODES.has(details.code);
    this.cause = details.cause;
    this.statusCode = details.statusCode;
  }

  toJSON(): Record<string, unknown> {
    return {
      code: this.code,
      provider: this.provider,
      message: this.message,
      retryable: this.retryable,
      ...(this.model !== undefined ? { model: this.model } : {}),
      ...(this.statusCode !== undefined ? { statusCode: this.statusCode } : {}),
    };
  }
}

export const isRetryableError = (error: unknown): boolean => {
  if (error instanceof AiProviderError) return error.retryable;
  return false;
};
