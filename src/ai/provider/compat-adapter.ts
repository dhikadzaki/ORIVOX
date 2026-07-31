import type { AiConfig } from '../config/ai-config.types.js';
import type { AiProvider, AiProviderCapability, AiProviderHealth, AiRequest, AiResponse } from './provider.types.js';
import { AiProviderError } from './provider-errors.js';
import { AbstractAiProvider, withTimeout } from './provider-base.js';
import type { ReasoningProvider } from '../../core/reasoning/engine.js';

export class ReasoningCompatAdapter extends AbstractAiProvider {
  readonly name: string;
  readonly config: AiConfig;
  private readonly inner: ReasoningProvider;

  constructor(inner: ReasoningProvider, config: AiConfig) {
    super();
    this.inner = inner;
    this.name = inner.name;
    this.config = config;
  }

  getCapabilities(): AiProviderCapability[] {
    return ['chat'];
  }

  async health(): Promise<AiProviderHealth> {
    try {
      if (this.inner.healthCheck !== undefined) {
        const h = await this.inner.healthCheck();
        return {
          available: h.available,
          configured: h.configured ?? false,
          provider: this.name,
          model: h.model,
          capabilities: this.getCapabilities(),
          message: h.message,
        };
      }
      return {
        available: this.inner.isAvailable(),
        configured: this.inner.isAvailable(),
        provider: this.name,
        capabilities: this.getCapabilities(),
      };
    } catch {
      return {
        available: false,
        configured: false,
        provider: this.name,
        capabilities: [],
        message: 'Health check failed.',
      };
    }
  }

  async chat(request: AiRequest): Promise<AiResponse> {
    const lastMessage = request.messages[request.messages.length - 1];
    const task = lastMessage?.content ?? '';
    const context = JSON.stringify({ messages: request.messages, config: request.config });

    const timeoutMs = request.config.provider.timeoutMs;

    const analyzePromise = this.inner.analyze({
      task,
      context,
      signal: request.signal,
    });

    let response;
    try {
      response = await withTimeout(analyzePromise, timeoutMs, this.name, request.signal);
    } catch (error) {
      if (error instanceof AiProviderError) throw error;
      throw new AiProviderError({
        code: 'PROVIDER_ERROR',
        provider: this.name,
        message: error instanceof Error ? error.message : 'Provider call failed.',
        cause: error instanceof Error ? error : undefined,
      });
    }

    return {
      content: response.result,
      provider: response.provider,
      model: response.model,
      usage: response.usage
        ? {
            inputTokens: response.usage.inputTokens ?? 0,
            outputTokens: response.usage.outputTokens ?? 0,
            totalTokens: response.usage.totalTokens ?? 0,
          }
        : undefined,
      finishReason: response.finishReason,
    };
  }
}

export const wrapReasoningProvider = (
  provider: ReasoningProvider,
  config: AiConfig
): AiProvider => new ReasoningCompatAdapter(provider, config);
