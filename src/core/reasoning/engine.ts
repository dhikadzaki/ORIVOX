export interface ReasoningRequest {
  task: string;
  context: string;
}

export interface ReasoningResponse {
  result: string;
  provider: string;
  meta: Record<string, unknown>;
}

export interface ProviderHealth {
  available: boolean;
  message: string;
}

export class ProviderUnavailableError extends Error {
  constructor(provider: string) {
    super(`Reasoning provider '${provider}' is not available.`);
    this.name = 'ProviderUnavailableError';
  }
}

export interface ReasoningProvider {
  readonly name: string;
  isAvailable(): boolean;
  healthCheck?(): Promise<ProviderHealth>;
  analyze(request: ReasoningRequest): Promise<ReasoningResponse>;
}
