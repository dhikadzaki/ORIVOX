import { createAiProviderRegistry, createAiNoopProvider, createAiGroqProvider, type AiProviderDescriptor, type AiProvider, type AiMessage } from '../../ai/provider/index.js';
import { createDefaultAiEngine, type AiEngine } from '../../ai/orchestrator/index.js';
import { resolveAiConfig } from '../../ai/config/index.js';
import { safeProviderIdentifier } from '../../core/reasoning/engine.js';
import type { ProviderHealth, ReasoningProvider, ReasoningRequest, ReasoningResponse } from '../../core/reasoning/engine.js';

export const createProductionAiProviderRegistry = () => {
  const registry = createAiProviderRegistry();

  const providers: AiProviderDescriptor[] = [
    {
      name: 'noop',
      description: 'No external AI provider; deterministic fallback only.',
      capabilities: [],
      factory: createAiNoopProvider,
    },
    {
      name: 'openai',
      description: 'OpenAI API provider (chat completion).',
      capabilities: ['chat', 'structured-output', 'streaming', 'tool-calling'],
      defaultModel: 'gpt-4.1-mini',
      credentialEnv: 'OPENAI_API_KEY',
      factory: createAiNoopProvider,
    },
    {
      name: 'ollama',
      description: 'Ollama local provider (self-hosted LLM).',
      capabilities: ['chat', 'streaming'],
      defaultModel: 'llama3.2',
      factory: createAiNoopProvider,
    },
    {
      name: 'groq',
      description: 'Groq LPU inference (OpenAI-compatible, fast inference).',
      capabilities: ['chat', 'streaming'],
      defaultModel: 'llama-3.3-70b-versatile',
      credentialEnv: 'GROQ_API_KEY',
      factory: createAiGroqProvider,
    },
  ];

  for (const descriptor of providers) {
    registry.register(descriptor);
  }

  return registry;
};

export const createProductionAiEngine = (): AiEngine => {
  const registry = createProductionAiProviderRegistry();
  const config = resolveAiConfig();
  return createDefaultAiEngine({ providerRegistry: registry, defaultConfig: config });
};

export const createAiEngineReasoningProvider = (): ReasoningProvider => {
  const config = resolveAiConfig();
  const registry = createProductionAiProviderRegistry();
  const model = config.provider.model;

  let aiProvider: AiProvider;
  try {
    aiProvider = registry.create(config);
  } catch {
    const configNoop = resolveAiConfig();
    configNoop.provider.name = 'noop';
    aiProvider = registry.create(configNoop);
  }

  return {
    name: aiProvider.name,
    ...(model === undefined ? {} : { model }),
    isAvailable: () => aiProvider.isAvailable(),
    healthCheck: async (): Promise<ProviderHealth> => {
      const h = await aiProvider.health();
      return { available: h.available, configured: h.configured, message: h.message ?? '' };
    },
    analyze: async (request: ReasoningRequest): Promise<ReasoningResponse> => {
      const messages: AiMessage[] = [
        { role: 'system', content: `You are ORIVOX, a deterministic autonomous architecture platform. Task: ${request.task}` },
        { role: 'user', content: request.context },
      ];
      const response = await aiProvider.chat({
        messages,
        config,
        signal: request.signal,
      });
      return {
        result: response.content,
        provider: safeProviderIdentifier(response.provider),
        meta: {},
        ...(response.model === undefined ? {} : { model: response.model }),
        ...(aiProvider.name === 'noop' ? { deterministic: true } : {}),
      };
    },
  };
};
