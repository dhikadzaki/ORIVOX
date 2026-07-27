import {
  ProviderError,
  ProviderHealth,
  ReasoningProvider,
  ReasoningRequest,
  ReasoningResponse,
} from '../../core/reasoning/engine.js';
import { ProviderRetryPolicy } from '../config/providerConfig.js';
import {
  assertRequestSize,
  FetchLike,
  joinProviderUrl,
  requestJson,
} from './providerHttp.js';

export interface OllamaProviderOptions {
  model: string;
  endpoint: string;
  timeoutMs: number;
  retry: ProviderRetryPolicy;
  fetch?: FetchLike;
}

const record = (value: unknown): Record<string, unknown> | undefined =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;

const tokenCount = (value: unknown): number | undefined =>
  Number.isInteger(value) && (value as number) >= 0
    ? (value as number)
    : undefined;

export const createOllamaReasoningProvider = (
  options: OllamaProviderOptions
): ReasoningProvider => {
  const fetchFn = options.fetch ?? globalThis.fetch;
  const health = (connectivity: ProviderHealth['connectivity']): ProviderHealth => ({
    available: true,
    configured: true,
    model: options.model,
    endpoint: options.endpoint,
    credentialPresent: false,
    connectivity,
    message: 'Ollama is configured; connectivity has not been tested.',
  });

  return {
    name: 'ollama',
    model: options.model,
    isAvailable: () => true,
    healthCheck: async () => health('not-tested'),
    testConnection: async () => {
      await requestJson({
        provider: 'ollama',
        url: joinProviderUrl(options.endpoint, '/api/tags'),
        init: {},
        timeoutMs: options.timeoutMs,
        retry: options.retry,
        fetch: fetchFn,
        notFoundCode: 'ENDPOINT_UNREACHABLE',
      });
      return {
        ...health('reachable'),
        message: 'Ollama connectivity test succeeded.',
      };
    },
    analyze: async (request: ReasoningRequest): Promise<ReasoningResponse> => {
      const body = JSON.stringify({
        model: options.model,
        prompt: `Task:\n${request.task}\n\nContext:\n${request.context}`,
        stream: false,
      });
      assertRequestSize('ollama', body);
      const payload = await requestJson({
        provider: 'ollama',
        url: joinProviderUrl(options.endpoint, '/api/generate'),
        init: {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body,
        },
        timeoutMs: options.timeoutMs,
        retry: options.retry,
        fetch: fetchFn,
        signal: request.signal,
        notFoundCode: 'UNSUPPORTED_MODEL',
      });
      const response = record(payload);
      const result = response?.response;
      if (typeof result !== 'string' || result.trim().length === 0) {
        throw new ProviderError({
          code: 'INVALID_RESPONSE',
          provider: 'ollama',
          message: 'Ollama returned a response without generated text.',
          retryable: false,
        });
      }
      const inputTokens = tokenCount(response?.prompt_eval_count);
      const outputTokens = tokenCount(response?.eval_count);
      return {
        result,
        provider: 'ollama',
        model: typeof response?.model === 'string' ? response.model : options.model,
        deterministic: false,
        source: 'ai',
        ...(inputTokens === undefined && outputTokens === undefined
          ? {}
          : {
              usage: {
                inputTokens,
                outputTokens,
                ...(inputTokens === undefined || outputTokens === undefined
                  ? {}
                  : { totalTokens: inputTokens + outputTokens }),
              },
            }),
        ...(typeof response?.done_reason === 'string'
          ? { finishReason: response.done_reason }
          : {}),
        meta: {},
      };
    },
  };
};
