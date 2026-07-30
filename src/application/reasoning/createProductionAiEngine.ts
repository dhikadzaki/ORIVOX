import { createAiProviderRegistry, createAiNoopProvider, createAiGroqProvider, type AiProviderDescriptor } from '../../ai/provider/index.js';
import { createDefaultAiEngine, type AiEngine } from '../../ai/orchestrator/index.js';
import { resolveAiConfig } from '../../ai/config/index.js';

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
