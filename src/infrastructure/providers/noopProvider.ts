import {
  ReasoningProvider,
  ReasoningRequest,
  ReasoningResponse,
  ProviderError,
  ProviderErrorCode,
  ProviderUnavailableError,
} from '../../core/reasoning/engine.js';

export const createNoopProvider = (): ReasoningProvider => ({
  name: 'noop',
  isAvailable: () => false,
  healthCheck: async () => ({
    available: false,
    message: 'No external reasoning provider is configured.',
  }),
  analyze: async (_request: ReasoningRequest): Promise<ReasoningResponse> => {
    throw new ProviderUnavailableError('noop');
  },
});

export const createUnavailableProvider = (
  name: string,
  message: string,
  code: ProviderErrorCode = 'NOT_CONFIGURED',
  model?: string
): ReasoningProvider => {
  const unavailable = async (): Promise<never> => {
    throw new ProviderError({
      code,
      provider: name,
      message,
      retryable: false,
    });
  };
  return {
    name,
    ...(model === undefined ? {} : { model }),
    isAvailable: () => false,
    healthCheck: async () => ({
      available: false,
      configured: false,
      message,
      ...(model === undefined ? {} : { model }),
      connectivity: 'not-tested',
    }),
    testConnection: unavailable,
    analyze: unavailable,
  };
};
