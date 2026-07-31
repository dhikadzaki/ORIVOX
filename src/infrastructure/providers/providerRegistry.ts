import { ReasoningProvider } from '../../core/reasoning/engine.js';
import { ProviderConfiguration } from '../config/providerConfig.js';
import { createNoopProvider, createUnavailableProvider } from './noopProvider.js';
import { createOllamaReasoningProvider } from './ollamaProvider.js';
import { createOpenAIReasoningProvider } from './openaiProvider.js';
import { FetchLike } from './providerHttp.js';

export interface ProviderDescriptor {
  name: string;
  description: string;
  defaultModel?: string;
  defaultEndpoint?: string;
  credentialEnv?: string;
  create(
    configuration: ProviderConfiguration,
    credential: string | undefined,
    fetch?: FetchLike
  ): ReasoningProvider;
}

export interface ProviderRegistry {
  list(): readonly Omit<ProviderDescriptor, 'create'>[];
  has(name: string): boolean;
  create(
    configuration: ProviderConfiguration,
    env?: NodeJS.ProcessEnv,
    fetch?: FetchLike
  ): ReasoningProvider;
}

const builtInDescriptors: ProviderDescriptor[] = [
  {
    name: 'noop',
    description: 'Deterministic mode without an external AI provider.',
    create: () => createNoopProvider(),
  },
  {
    name: 'openai',
    description: 'OpenAI Chat Completions over native fetch.',
    defaultModel: 'gpt-4.1-mini',
    defaultEndpoint: 'https://api.openai.com/v1',
    credentialEnv: 'OPENAI_API_KEY',
    create: (configuration, credential, fetch) =>
      createOpenAIReasoningProvider({
        model: configuration.model ?? 'gpt-4.1-mini',
        endpoint: configuration.endpoint ?? 'https://api.openai.com/v1',
        apiKey: credential,
        timeoutMs: configuration.timeoutMs,
        retry: configuration.retry,
        fetch,
      }),
  },
  {
    name: 'ollama',
    description: 'Local Ollama generate API over native fetch.',
    defaultModel: 'llama3.2',
    defaultEndpoint: 'http://127.0.0.1:11434',
    create: (configuration, _credential, fetch) =>
      createOllamaReasoningProvider({
        model: configuration.model ?? 'llama3.2',
        endpoint: configuration.endpoint ?? 'http://127.0.0.1:11434',
        timeoutMs: configuration.timeoutMs,
        retry: configuration.retry,
        fetch,
      }),
  },
  {
    name: 'groq',
    description: 'Groq LPU inference (OpenAI-compatible). Managed by new AI engine.',
    defaultModel: 'llama-3.3-70b-versatile',
    defaultEndpoint: 'https://api.groq.com/openai/v1',
    credentialEnv: 'GROQ_API_KEY',
    create: (configuration, credential, fetch) =>
      createOpenAIReasoningProvider({
        model: configuration.model ?? 'llama-3.3-70b-versatile',
        endpoint: configuration.endpoint ?? 'https://api.groq.com/openai/v1',
        apiKey: credential,
        timeoutMs: configuration.timeoutMs,
        retry: configuration.retry,
        fetch,
      }),
  },
];

export const createProviderRegistry = (
  additionalDescriptors: readonly ProviderDescriptor[] = []
): ProviderRegistry => {
  const descriptors = new Map<string, ProviderDescriptor>();
  for (const descriptor of [...builtInDescriptors, ...additionalDescriptors]) {
    const name = descriptor.name.toLowerCase();
    if (!/^[a-z][a-z0-9-]*$/.test(name)) {
      throw new Error(`Reasoning provider '${name}' has an invalid identifier.`);
    }
    if (descriptors.has(name)) {
      throw new Error(`Reasoning provider '${name}' is already registered.`);
    }
    descriptors.set(name, { ...descriptor, name });
  }

  return {
    list: () =>
      Object.freeze(
        [...descriptors.values()].map(({ create: _create, ...descriptor }) =>
          Object.freeze({ ...descriptor })
        )
      ),
    has: (name) => descriptors.has(name.toLowerCase()),
    create: (configuration, env = process.env, fetch) => {
      const descriptor = descriptors.get(configuration.name.toLowerCase());
      if (!descriptor) {
        return createUnavailableProvider(
          configuration.name,
          `Unknown reasoning provider '${configuration.name}'.`,
          'NOT_CONFIGURED',
          configuration.model
        );
      }
      const invalidIssue = configuration.issues.find(
        (issue) => !issue.startsWith('Environment variable ')
      );
      if (invalidIssue) {
        return createUnavailableProvider(
          configuration.name,
          invalidIssue,
          'NOT_CONFIGURED',
          configuration.model
        );
      }
      const credential = configuration.credentialEnv
        ? env[configuration.credentialEnv]
        : undefined;
      return descriptor.create(configuration, credential, fetch);
    },
  };
};
