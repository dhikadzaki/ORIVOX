import { serializeProviderError } from '../../core/reasoning/engine.js';
import {
  ProviderConfiguration,
  ProviderConfigSource,
} from '../../infrastructure/config/providerConfig.js';
import { CommandContext } from '../commandContext.js';

export interface ProviderListItem {
  name: string;
  description: string;
  defaultModel?: string;
  defaultEndpoint?: string;
  selected: boolean;
}

export interface ProviderStatusResult {
  configuration: ProviderConfiguration;
  connectivity: 'not-tested' | 'reachable' | 'unreachable';
}

export interface ProviderTestResult extends ProviderStatusResult {
  success: boolean;
  message: string;
  error?: ReturnType<typeof serializeProviderError>;
}

const fallbackConfiguration = (context: CommandContext): ProviderConfiguration => {
  const configured = context.provider.isAvailable();
  return {
    name: context.provider.name,
    source: 'default' satisfies ProviderConfigSource,
    ...(context.provider.model === undefined
      ? {}
      : { model: context.provider.model }),
    timeoutMs: 30_000,
    retry: { maxAttempts: 1, baseDelayMs: 250 },
    credentialPresent: false,
    credentialRequired: false,
    configured,
    issues: configured
      ? Object.freeze([])
      : Object.freeze(['No external reasoning provider is configured.']),
  };
};

export const listProviders = (context: CommandContext): ProviderListItem[] => {
  const selected = context.providerConfiguration?.name ?? context.provider.name;
  const descriptors = context.providerRegistry?.list() ?? [
    {
      name: context.provider.name,
      description: 'Current reasoning provider.',
    },
  ];
  return descriptors.map((descriptor) => ({
    ...descriptor,
    selected: descriptor.name === selected,
  }));
};

export const getProviderStatus = (
  context: CommandContext
): ProviderStatusResult => ({
  configuration:
    context.providerConfiguration ?? fallbackConfiguration(context),
  connectivity: 'not-tested',
});

export const testProviderConnection = async (
  context: CommandContext
): Promise<ProviderTestResult> => {
  const status = getProviderStatus(context);
  if (!context.provider.testConnection) {
    return {
      ...status,
      success: false,
      message:
        context.provider.name === 'noop'
          ? 'No external provider is selected; deterministic reasoning remains available.'
          : `${context.provider.name} does not expose a connectivity test.`,
    };
  }

  try {
    const health = await context.provider.testConnection();
    return {
      ...status,
      connectivity: health.connectivity ?? (health.available ? 'reachable' : 'unreachable'),
      success: health.available,
      message: health.message,
    };
  } catch (error) {
    const serialized = serializeProviderError(error);
    return {
      ...status,
      connectivity: 'unreachable',
      success: false,
      message: serialized.message,
      error: serialized,
    };
  }
};
