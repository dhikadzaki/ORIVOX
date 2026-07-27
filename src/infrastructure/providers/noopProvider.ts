import {
  ReasoningProvider,
  ReasoningRequest,
  ReasoningResponse,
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
