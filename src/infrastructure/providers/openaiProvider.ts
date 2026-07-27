import {
  ProviderError,
  ProviderHealth,
  ReasoningProvider,
  ReasoningRequest,
  ReasoningResponse,
  ReasoningUsage,
} from '../../core/reasoning/engine.js';
import { ProviderRetryPolicy } from '../config/providerConfig.js';
import {
  assertRequestSize,
  FetchLike,
  joinProviderUrl,
  requestJson,
} from './providerHttp.js';

export interface OpenAIProviderOptions {
  model: string;
  endpoint: string;
  apiKey?: string;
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

export const createOpenAIReasoningProvider = (
  options: OpenAIProviderOptions
): ReasoningProvider => {
  const fetchFn = options.fetch ?? globalThis.fetch;
  const credentialPresent = Boolean(options.apiKey?.trim());

  const health = (connectivity: ProviderHealth['connectivity']): ProviderHealth => ({
    available: credentialPresent,
    configured: credentialPresent,
    model: options.model,
    endpoint: options.endpoint,
    credentialPresent,
    connectivity,
    message: credentialPresent
      ? 'OpenAI is configured; connectivity has not been tested.'
      : 'OpenAI requires the configured credential environment variable.',
  });

  const requireCredential = (): string => {
    if (!options.apiKey?.trim()) {
      throw new ProviderError({
        code: 'MISSING_CREDENTIALS',
        provider: 'openai',
        message: 'OpenAI credentials are missing. Set the configured credential environment variable.',
        retryable: false,
      });
    }
    return options.apiKey;
  };

  return {
    name: 'openai',
    model: options.model,
    isAvailable: () => credentialPresent,
    healthCheck: async () => health('not-tested'),
    testConnection: async () => {
      const apiKey = requireCredential();
      await requestJson({
        provider: 'openai',
        url: joinProviderUrl(options.endpoint, '/models'),
        init: { headers: { Authorization: `Bearer ${apiKey}` } },
        timeoutMs: options.timeoutMs,
        retry: options.retry,
        fetch: fetchFn,
        notFoundCode: 'ENDPOINT_UNREACHABLE',
      });
      return {
        ...health('reachable'),
        message: 'OpenAI connectivity test succeeded.',
      };
    },
    analyze: async (request: ReasoningRequest): Promise<ReasoningResponse> => {
      const apiKey = requireCredential();
      const body = JSON.stringify({
        model: options.model,
        messages: [
          {
            role: 'user',
            content: `Task:\n${request.task}\n\nContext:\n${request.context}`,
          },
        ],
        stream: false,
      });
      assertRequestSize('openai', body);
      const payload = await requestJson({
        provider: 'openai',
        url: joinProviderUrl(options.endpoint, '/chat/completions'),
        init: {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body,
        },
        timeoutMs: options.timeoutMs,
        retry: options.retry,
        fetch: fetchFn,
        signal: request.signal,
        notFoundCode: 'UNSUPPORTED_MODEL',
      });
      const response = record(payload);
      const choices = response?.choices;
      const firstChoice = Array.isArray(choices) ? record(choices[0]) : undefined;
      const message = record(firstChoice?.message);
      const result = message?.content;
      if (typeof result !== 'string' || result.trim().length === 0) {
        throw new ProviderError({
          code: 'INVALID_RESPONSE',
          provider: 'openai',
          message: 'OpenAI returned a response without generated text.',
          retryable: false,
        });
      }
      const usageRecord = record(response?.usage);
      const usage: ReasoningUsage = {
        inputTokens: tokenCount(usageRecord?.prompt_tokens),
        outputTokens: tokenCount(usageRecord?.completion_tokens),
        totalTokens: tokenCount(usageRecord?.total_tokens),
      };
      return {
        result,
        provider: 'openai',
        model:
          typeof response?.model === 'string' ? response.model : options.model,
        deterministic: false,
        source: 'ai',
        ...(Object.values(usage).some((count) => count !== undefined)
          ? { usage }
          : {}),
        ...(typeof firstChoice?.finish_reason === 'string'
          ? { finishReason: firstChoice.finish_reason }
          : {}),
        meta: {},
      };
    },
  };
};
