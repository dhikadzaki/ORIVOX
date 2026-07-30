import type { AiConfig } from '../config/ai-config.types.js';
import type { AiProvider, AiProviderDescriptor, AiProviderRegistry } from './provider.types.js';
import { AiProviderError } from './provider-errors.js';

export const createAiProviderRegistry = (): AiProviderRegistry => {
  const descriptors = new Map<string, AiProviderDescriptor>();

  const normalize = (name: string): string => name.trim().toLocaleLowerCase('en-US');

  const register = (descriptor: AiProviderDescriptor): void => {
    const key = normalize(descriptor.name);
    if (descriptors.has(key)) {
      throw new AiProviderError({
        code: 'CONFIGURATION_ERROR',
        provider: descriptor.name,
        message: `Provider '${descriptor.name}' is already registered.`,
      });
    }
    descriptors.set(key, { ...descriptor, capabilities: [...descriptor.capabilities] });
  };

  const create = (config: AiConfig): AiProvider => {
    const key = normalize(config.provider.name);
    const descriptor = descriptors.get(key);
    if (descriptor === undefined) {
      throw new AiProviderError({
        code: 'NOT_CONFIGURED',
        provider: config.provider.name,
        message: `AI provider '${config.provider.name}' is not registered.`,
      });
    }
    return descriptor.factory(config);
  };

  const list = (): readonly AiProviderDescriptor[] =>
    Array.from(descriptors.values());

  const get = (name: string): AiProviderDescriptor | undefined => {
    const d = descriptors.get(normalize(name));
    return d === undefined ? undefined : { ...d, capabilities: [...d.capabilities] };
  };

  return { register, create, list, get };
};
