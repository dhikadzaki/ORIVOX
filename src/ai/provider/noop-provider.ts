import type { AiConfig } from '../config/ai-config.types.js';
import type { AiProvider, AiProviderCapability, AiProviderHealth, AiRequest, AiResponse } from './provider.types.js';
import { AiProviderError } from './provider-errors.js';
import { AbstractAiProvider } from './provider-base.js';

export class AiNoopProvider extends AbstractAiProvider {
  readonly name = 'noop';
  readonly config: AiConfig;

  constructor(config: AiConfig) {
    super();
    this.config = config;
  }

  getCapabilities(): AiProviderCapability[] {
    return [];
  }

  health(): Promise<AiProviderHealth> {
    return Promise.resolve({
      available: true,
      configured: false,
      provider: 'noop',
      capabilities: [],
      message: 'Noop provider is available but not configured for AI enrichment.',
    });
  }

  chat(_request: AiRequest): Promise<AiResponse> {
    throw new AiProviderError({
      code: 'NOT_CONFIGURED',
      provider: 'noop',
      message: 'No AI provider is configured. Set ORIVOX_AI_PROVIDER to enable AI enrichment.',
      retryable: false,
    });
  }
}

export const createAiNoopProvider = (config: AiConfig): AiProvider =>
  new AiNoopProvider(config);
