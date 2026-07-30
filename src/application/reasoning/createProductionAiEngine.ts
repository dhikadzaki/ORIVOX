import { createAiProviderRegistry, createAiNoopProvider } from '../../ai/provider/index.js';
import { createDefaultAiEngine, type AiEngine } from '../../ai/orchestrator/index.js';
import { resolveAiConfig } from '../../ai/config/index.js';

export const createProductionAiProviderRegistry = () => {
  const registry = createAiProviderRegistry();

  registry.register({
    name: 'noop',
    description: 'No external AI provider; deterministic fallback only.',
    capabilities: [],
    factory: createAiNoopProvider,
  });

  return registry;
};

export const createProductionAiEngine = (): AiEngine => {
  const registry = createProductionAiProviderRegistry();
  const config = resolveAiConfig();
  return createDefaultAiEngine({ providerRegistry: registry, defaultConfig: config });
};
