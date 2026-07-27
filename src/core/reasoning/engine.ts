export interface ReasoningRequest {
  task: string;
  context: string;
  signal?: AbortSignal;
}

export type ReasoningSource =
  | 'deterministic'
  | 'ai'
  | 'deterministic-fallback';

export interface ReasoningUsage {
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
}

export type ProviderErrorCode =
  | 'NOT_CONFIGURED'
  | 'MISSING_CREDENTIALS'
  | 'AUTHENTICATION_FAILED'
  | 'ENDPOINT_UNREACHABLE'
  | 'TIMEOUT'
  | 'RATE_LIMITED'
  | 'INVALID_RESPONSE'
  | 'UNSUPPORTED_MODEL'
  | 'PROVIDER_INTERNAL'
  | 'INVALID_REQUEST';

export interface ProviderErrorDetails {
  code: ProviderErrorCode;
  provider: string;
  message: string;
  retryable: boolean;
  status?: number;
}

const PROVIDER_IDENTIFIER_PATTERN = /^[A-Za-z][A-Za-z0-9-]*$/;

export const safeProviderIdentifier = (provider: string): string =>
  PROVIDER_IDENTIFIER_PATTERN.test(provider) ? provider : 'unknown';

export interface ReasoningResponse {
  result: string;
  provider: string;
  meta: Record<string, unknown>;
  model?: string;
  deterministic?: boolean;
  source?: ReasoningSource;
  usage?: ReasoningUsage;
  finishReason?: string;
  fallbackError?: ProviderErrorDetails;
}

export interface ProviderHealth {
  available: boolean;
  message: string;
  configured?: boolean;
  model?: string;
  endpoint?: string;
  credentialPresent?: boolean;
  connectivity?: 'not-tested' | 'reachable' | 'unreachable';
}

export class ProviderError extends Error {
  readonly code: ProviderErrorCode;
  readonly provider: string;
  readonly retryable: boolean;
  readonly status?: number;

  constructor(details: ProviderErrorDetails) {
    super(publicProviderErrorMessage(details.code, details.provider));
    this.name = 'ProviderError';
    this.code = details.code;
    this.provider = safeProviderIdentifier(details.provider);
    this.retryable = details.retryable;
    this.status = details.status;
  }

  toJSON(): ProviderErrorDetails {
    return {
      code: this.code,
      provider: this.provider,
      message: publicProviderErrorMessage(this.code, this.provider),
      retryable: this.retryable,
      ...(this.status === undefined ? {} : { status: this.status }),
    };
  }
}

const publicProviderErrorMessage = (
  code: ProviderErrorCode,
  provider: string
): string => {
  const safeProvider = safeProviderIdentifier(provider);
  const messages: Record<ProviderErrorCode, string> = {
    NOT_CONFIGURED: `${safeProvider} is not configured.`,
    MISSING_CREDENTIALS: `${safeProvider} credentials are missing. Set the configured credential environment variable.`,
    AUTHENTICATION_FAILED: `Authentication with ${safeProvider} failed. Verify the configured credential.`,
    ENDPOINT_UNREACHABLE: `The ${safeProvider} endpoint is unreachable.`,
    TIMEOUT: `${safeProvider} did not respond before the request timeout.`,
    RATE_LIMITED: `${safeProvider} rate-limited the request. Retry later or adjust the retry policy.`,
    INVALID_RESPONSE: `${safeProvider} returned an invalid response.`,
    UNSUPPORTED_MODEL: `The configured model is not supported by ${safeProvider}.`,
    PROVIDER_INTERNAL: `${safeProvider} reported an internal failure.`,
    INVALID_REQUEST: `${safeProvider} rejected the request as invalid.`,
  };
  return messages[code];
};

export class ProviderUnavailableError extends ProviderError {
  constructor(provider: string) {
    super({
      code: 'NOT_CONFIGURED',
      provider,
      message: `Reasoning provider '${provider}' is not available.`,
      retryable: false,
    });
    this.name = 'ProviderUnavailableError';
    this.message = `Reasoning provider '${provider}' is not available.`;
  }
}

export interface ReasoningProvider {
  readonly name: string;
  readonly model?: string;
  isAvailable(): boolean;
  healthCheck?(): Promise<ProviderHealth>;
  testConnection?(): Promise<ProviderHealth>;
  analyze(request: ReasoningRequest): Promise<ReasoningResponse>;
}

export const serializeProviderError = (error: unknown): ProviderErrorDetails => {
  if (error instanceof ProviderError) return error.toJSON();
  return {
    code: 'PROVIDER_INTERNAL',
    provider: 'unknown',
    message: 'The reasoning provider failed unexpectedly.',
    retryable: false,
  };
};
