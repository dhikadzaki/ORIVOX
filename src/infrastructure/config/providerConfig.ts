import { Workspace } from '../../core/knowledge/workspace.js';

export type ProviderConfigSource =
  | 'cli'
  | 'environment'
  | 'workspace'
  | 'default';

export interface ProviderRetryPolicy {
  maxAttempts: number;
  baseDelayMs: number;
}

export interface ProviderConfiguration {
  name: string;
  source: ProviderConfigSource;
  model?: string;
  endpoint?: string;
  timeoutMs: number;
  retry: ProviderRetryPolicy;
  credentialEnv?: string;
  credentialPresent: boolean;
  credentialRequired: boolean;
  configured: boolean;
  issues: readonly string[];
}

export interface ResolveProviderConfigurationOptions {
  workspace?: Workspace | null;
  env?: NodeJS.ProcessEnv;
  providerOverride?: string;
  supportedProviders?: readonly string[];
  credentialEnvironments?: Readonly<Record<string, string | undefined>>;
}

export const DEFAULT_PROVIDER_TIMEOUT_MS = 30_000;
export const DEFAULT_PROVIDER_RETRY: ProviderRetryPolicy = Object.freeze({
  maxAttempts: 1,
  baseDelayMs: 250,
});
export const OPENAI_DEFAULT_ENDPOINT = 'https://api.openai.com/v1';
export const OLLAMA_DEFAULT_ENDPOINT = 'http://127.0.0.1:11434';
export const OPENAI_DEFAULT_MODEL = 'gpt-4.1-mini';
export const OLLAMA_DEFAULT_MODEL = 'llama3.2';

const value = (candidate: string | undefined): string | undefined => {
  const trimmed = candidate?.trim();
  return trimmed ? trimmed : undefined;
};

const safeEndpoint = (
  candidate: string | undefined,
  issues: string[],
  provider: string,
  allowRemoteOllama: boolean
): string | undefined => {
  if (!candidate) return undefined;
  try {
    const parsed = new URL(candidate);
    if (
      (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') ||
      parsed.username ||
      parsed.password ||
      candidate.includes('?') ||
      candidate.includes('#') ||
      parsed.search ||
      parsed.hash
    ) {
      throw new Error('unsafe endpoint');
    }
    const endpoint = parsed.toString().replace(/\/$/, '');
    if (
      provider === 'openai' &&
      (parsed.protocol !== 'https:' ||
        parsed.origin !== 'https://api.openai.com' ||
        parsed.pathname.replace(/\/$/, '') !== '/v1')
    ) {
      issues.push('Workspace OpenAI endpoint must be https://api.openai.com/v1.');
      return undefined;
    }
    const localOllamaHosts = new Set(['localhost', '127.0.0.1', '[::1]']);
    if (
      provider === 'ollama' &&
      !allowRemoteOllama &&
      !localOllamaHosts.has(parsed.hostname)
    ) {
      issues.push(
        'Workspace Ollama endpoint must use localhost; set OLLAMA_HOST for an explicit remote endpoint.'
      );
      return undefined;
    }
    return endpoint;
  } catch {
    issues.push(
      'Provider endpoint must be an HTTP(S) base URL without credentials, query parameters, or fragments.'
    );
    return undefined;
  }
};

let _legacyProviderWarned = false;

const warnLegacyProviderEnv = (): void => {
  if (!_legacyProviderWarned) {
    console.warn('[deprecation] Environment variable ORIVOX_PROVIDER is deprecated. Use ORIVOX_AI_PROVIDER instead.');
    _legacyProviderWarned = true;
  }
};

export const resolveProviderConfiguration = (
  options: ResolveProviderConfigurationOptions = {}
): ProviderConfiguration => {
  const env = options.env ?? process.env;
  const workspaceConfig = options.workspace?.provider;
  const override = value(options.providerOverride);
  const aiProviderEnv = value(env.ORIVOX_AI_PROVIDER);
  const legacyProviderEnv = value(env.ORIVOX_PROVIDER);
  if (aiProviderEnv !== undefined && legacyProviderEnv !== undefined) {
    warnLegacyProviderEnv();
  }
  const environmentProvider = aiProviderEnv ?? (legacyProviderEnv !== undefined ? (warnLegacyProviderEnv(), legacyProviderEnv) : undefined);
  const workspaceProvider = value(workspaceConfig?.name);
  const selected = (
    override ?? environmentProvider ?? workspaceProvider ?? 'noop'
  ).toLowerCase();
  const source: ProviderConfigSource = override
    ? 'cli'
    : environmentProvider
      ? 'environment'
      : workspaceProvider
        ? 'workspace'
        : 'default';
  const workspaceMatches = workspaceProvider?.toLowerCase() === selected;
  const issues: string[] = [];
  const supported = (
    options.supportedProviders ?? ['noop', 'openai', 'ollama']
  ).some((name) => name.toLowerCase() === selected);
  if (!supported) issues.push(`Unknown reasoning provider '${selected}'.`);

  const defaultModel =
    selected === 'openai'
      ? OPENAI_DEFAULT_MODEL
      : selected === 'ollama'
        ? OLLAMA_DEFAULT_MODEL
        : undefined;
  let _legacyModelWarned = false;
  const warnLegacyModelEnv = (): void => {
    if (!_legacyModelWarned) {
      console.warn('[deprecation] Environment variable ORIVOX_MODEL is deprecated. Use ORIVOX_AI_MODEL instead.');
      _legacyModelWarned = true;
    }
  };
  const model =
    value(env.ORIVOX_AI_MODEL) ??
    (value(env.ORIVOX_MODEL) !== undefined ? (warnLegacyModelEnv(), value(env.ORIVOX_MODEL)) : undefined) ??
    (workspaceMatches ? value(workspaceConfig?.model) : undefined) ??
    defaultModel;
  const ollamaEnvironmentEndpoint =
    selected === 'ollama' ? value(env.OLLAMA_HOST) : undefined;
  const endpointCandidate =
    selected === 'ollama'
      ? ollamaEnvironmentEndpoint ??
        (workspaceMatches ? value(workspaceConfig?.endpoint) : undefined) ??
        OLLAMA_DEFAULT_ENDPOINT
      : selected === 'openai'
        ? (workspaceMatches ? value(workspaceConfig?.endpoint) : undefined) ??
          OPENAI_DEFAULT_ENDPOINT
        : workspaceMatches
          ? value(workspaceConfig?.endpoint)
          : undefined;
  const endpoint = safeEndpoint(
    endpointCandidate,
    issues,
    selected,
    ollamaEnvironmentEndpoint !== undefined
  );
  const timeoutMs =
    workspaceMatches && workspaceConfig?.timeoutMs !== undefined
      ? workspaceConfig.timeoutMs
      : DEFAULT_PROVIDER_TIMEOUT_MS;
  const retry =
    workspaceMatches && workspaceConfig?.retry
      ? { ...workspaceConfig.retry }
      : { ...DEFAULT_PROVIDER_RETRY };
  const expectedCredentialEnv =
    options.credentialEnvironments?.[selected] ??
    (selected === 'openai' ? 'OPENAI_API_KEY' : undefined);
  const workspaceCredentialEnv = workspaceMatches
    ? value(workspaceConfig?.credentialEnv)
    : undefined;
  if (
    workspaceCredentialEnv !== undefined &&
    workspaceCredentialEnv !== expectedCredentialEnv
  ) {
    issues.push(
      expectedCredentialEnv
        ? `${selected} credentials must reference ${expectedCredentialEnv}.`
        : `${selected} does not accept a workspace credential reference.`
    );
  }
  const credentialEnv = expectedCredentialEnv;
  const credentialRequired = credentialEnv !== undefined;
  const credentialPresent = credentialEnv
    ? value(env[credentialEnv]) !== undefined
    : false;
  if (credentialRequired && !credentialPresent) {
    issues.push(`Environment variable ${credentialEnv} is not set.`);
  }

  return Object.freeze({
    name: selected,
    source,
    ...(model === undefined ? {} : { model }),
    ...(endpoint === undefined ? {} : { endpoint }),
    timeoutMs,
    retry: Object.freeze(retry),
    ...(credentialEnv === undefined ? {} : { credentialEnv }),
    credentialPresent,
    credentialRequired,
    configured: selected !== 'noop' && supported && issues.length === 0,
    issues: Object.freeze(issues),
  });
};
