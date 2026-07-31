import type { AiConfig } from '../config/ai-config.types.js';
import type { AiProvider, AiProviderCapability, AiProviderHealth, AiRequest, AiResponse } from './provider.types.js';
import { AiProviderError } from './provider-errors.js';
import { AbstractAiProvider, withTimeout } from './provider-base.js';

const GROQ_API_BASE = 'https://api.groq.com/openai/v1';

interface GroqChoice {
  message: { content: string; role: string };
  finish_reason: string;
}

interface GroqResponse {
  id: string;
  model: string;
  choices: GroqChoice[];
  usage: { prompt_tokens: number; completion_tokens: number; total_tokens: number };
}

export class AiGroqProvider extends AbstractAiProvider {
  readonly name = 'groq';
  readonly config: AiConfig;
  private readonly apiKey: string;

  constructor(config: AiConfig) {
    super();
    this.config = config;
    this.apiKey = process.env.GROQ_API_KEY ?? '';
  }

  getCapabilities(): AiProviderCapability[] {
    return ['chat', 'streaming'];
  }

  isAvailable(): boolean {
    return this.apiKey.length > 0;
  }

  async health(): Promise<AiProviderHealth> {
    if (!this.isAvailable()) {
      return { available: false, configured: false, provider: 'groq', capabilities: ['chat', 'streaming'], message: 'GROQ_API_KEY is not set.' };
    }
    try {
      const response = await fetch(`${GROQ_API_BASE}/models`, {
        headers: { Authorization: `Bearer ${this.apiKey}` },
        signal: AbortSignal.timeout(5_000),
      });
      return { available: response.ok, configured: true, provider: 'groq', capabilities: ['chat', 'streaming'], message: response.ok ? 'Groq API is reachable.' : `Groq API returned ${response.status}.` };
    } catch {
      return { available: false, configured: true, provider: 'groq', capabilities: ['chat', 'streaming'], message: 'Groq API is unreachable.' };
    }
  }

  async chat(request: AiRequest): Promise<AiResponse> {
    if (!this.isAvailable()) {
      throw new AiProviderError({ code: 'NOT_CONFIGURED', provider: 'groq', message: 'GROQ_API_KEY is not set.', retryable: false });
    }

    const model = request.config.provider.model ?? 'llama-3.3-70b-versatile';
    const temperature = request.config.provider.temperature ?? 0.3;
    const maxTokens = request.config.provider.maxTokens ?? 2048;
    const timeoutMs = request.config.provider.timeoutMs ?? 30_000;

    const body = {
      model,
      messages: request.messages.map((m) => ({ role: m.role, content: m.content })),
      temperature,
      max_tokens: maxTokens,
      stream: false,
    };

    const fetchPromise = fetch(`${GROQ_API_BASE}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify(body),
    });

    const response = await withTimeout(fetchPromise, timeoutMs, 'groq', request.signal);

    if (!response.ok) {
      const errorBody = await response.text().catch(() => '');
      if (response.status === 401 || response.status === 403) {
        throw new AiProviderError({ code: 'AUTHENTICATION_FAILED', provider: 'groq', message: 'Invalid GROQ_API_KEY.', retryable: false });
      }
      if (response.status === 429) {
        throw new AiProviderError({ code: 'RATE_LIMITED', provider: 'groq', message: 'Groq API rate limit exceeded.', retryable: true });
      }
      throw new AiProviderError({ code: 'PROVIDER_ERROR', provider: 'groq', message: `Groq API returned ${response.status}: ${errorBody.slice(0, 200)}`, retryable: response.status >= 500 });
    }

    const data: GroqResponse = await response.json();
    const choice = data.choices?.[0];

    if (!choice) {
      throw new AiProviderError({ code: 'INVALID_RESPONSE', provider: 'groq', message: 'Groq returned no choices.', retryable: false });
    }

    return {
      content: choice.message.content,
      provider: 'groq',
      model: data.model,
      usage: data.usage ? { inputTokens: data.usage.prompt_tokens, outputTokens: data.usage.completion_tokens, totalTokens: data.usage.total_tokens } : undefined,
      finishReason: choice.finish_reason,
    };
  }
}

export const createAiGroqProvider = (config: AiConfig): AiProvider =>
  new AiGroqProvider(config);
