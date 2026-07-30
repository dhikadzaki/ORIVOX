import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { Workspace } from '../../../src/core/knowledge/workspace.js';
import {
  OLLAMA_DEFAULT_ENDPOINT,
  OPENAI_DEFAULT_MODEL,
  resolveProviderConfiguration,
} from '../../../src/infrastructure/config/providerConfig.js';
import { validateWorkspace } from '../../../src/infrastructure/config/workspaceConfig.js';
import {
  createProviderRegistry,
  ProviderDescriptor,
} from '../../../src/infrastructure/providers/providerRegistry.js';

const workspace = (provider?: Workspace['provider']): Workspace => ({
  name: 'test',
  version: '0.1.0',
  path: '/test',
  initialized: true,
  createdAt: '2024-01-01T00:00:00.000Z',
  updatedAt: '2024-01-01T00:00:00.000Z',
  ...(provider === undefined ? {} : { provider }),
});

describe('provider configuration', () => {
  it('defaults to deterministic noop mode', () => {
    const configuration = resolveProviderConfiguration({ env: {} });

    assert.equal(configuration.name, 'noop');
    assert.equal(configuration.source, 'default');
    assert.equal(configuration.configured, false);
    assert.deepEqual(configuration.issues, []);
  });

  it('loads non-secret workspace settings and checks a credential reference', () => {
    const configuration = resolveProviderConfiguration({
      workspace: workspace({
        name: 'OpenAI',
        model: 'workspace-model',
        endpoint: 'https://api.openai.com/v1/',
        timeoutMs: 1_500,
        retry: { maxAttempts: 3, baseDelayMs: 10 },
        credentialEnv: 'OPENAI_API_KEY',
      }),
      env: { OPENAI_API_KEY: 'secret-value' },
    });

    assert.equal(configuration.name, 'openai');
    assert.equal(configuration.source, 'workspace');
    assert.equal(configuration.model, 'workspace-model');
    assert.equal(configuration.endpoint, 'https://api.openai.com/v1');
    assert.equal(configuration.timeoutMs, 1_500);
    assert.deepEqual(configuration.retry, { maxAttempts: 3, baseDelayMs: 10 });
    assert.equal(configuration.credentialEnv, 'OPENAI_API_KEY');
    assert.equal(configuration.credentialPresent, true);
    assert.equal(configuration.configured, true);
    assert(!JSON.stringify(configuration).includes('secret-value'));

    const unrelatedCredential = resolveProviderConfiguration({
      workspace: workspace({
        name: 'openai',
        credentialEnv: 'AWS_SECRET_ACCESS_KEY',
      }),
      env: { AWS_SECRET_ACCESS_KEY: 'must-not-be-used' },
    });
    assert.equal(unrelatedCredential.credentialEnv, 'OPENAI_API_KEY');
    assert.equal(unrelatedCredential.credentialPresent, false);
    assert.match(unrelatedCredential.issues.join(' '), /must reference OPENAI_API_KEY/);
  });

  it('applies CLI, environment, and workspace precedence without mixing providers', () => {
    const fromEnvironment = resolveProviderConfiguration({
      workspace: workspace({ name: 'openai', model: 'workspace-model' }),
      env: {
        ORIVOX_PROVIDER: 'ollama',
        ORIVOX_MODEL: 'env-model',
        OLLAMA_HOST: 'http://ollama.internal:11434',
      },
    });
    assert.equal(fromEnvironment.name, 'ollama');
    assert.equal(fromEnvironment.source, 'environment');
    assert.equal(fromEnvironment.model, 'env-model');
    assert.equal(fromEnvironment.endpoint, 'http://ollama.internal:11434');

    const fromCli = resolveProviderConfiguration({
      workspace: workspace({ name: 'openai', model: 'workspace-model' }),
      env: { ORIVOX_PROVIDER: 'openai', OPENAI_API_KEY: 'key' },
      providerOverride: 'ollama',
    });
    assert.equal(fromCli.name, 'ollama');
    assert.equal(fromCli.source, 'cli');
    assert.equal(fromCli.model, 'llama3.2');
    assert.equal(fromCli.endpoint, OLLAMA_DEFAULT_ENDPOINT);
  });

  it('reports missing credentials, unsafe endpoints, and unknown providers safely', () => {
    const missing = resolveProviderConfiguration({
      env: { ORIVOX_PROVIDER: 'openai' },
    });
    assert.equal(missing.model, OPENAI_DEFAULT_MODEL);
    assert.equal(missing.configured, false);
    assert.match(missing.issues[0] ?? '', /OPENAI_API_KEY/);

    const unsafe = resolveProviderConfiguration({
      env: {
        ORIVOX_PROVIDER: 'ollama',
        OLLAMA_HOST: 'https://user:password@example.test?token=secret',
      },
    });
    assert.equal(unsafe.endpoint, undefined);
    assert.equal(unsafe.configured, false);
    assert(!JSON.stringify(unsafe).includes('password'));

    const remoteWorkspaceOllama = resolveProviderConfiguration({
      workspace: workspace({
        name: 'ollama',
        endpoint: 'http://metadata.internal:11434',
      }),
      env: {},
    });
    assert.equal(remoteWorkspaceOllama.configured, false);
    assert.match(remoteWorkspaceOllama.issues[0] ?? '', /localhost/);

    const explicitRemoteOllama = resolveProviderConfiguration({
      env: {
        ORIVOX_PROVIDER: 'ollama',
        OLLAMA_HOST: 'https://ollama.internal:11434',
      },
    });
    assert.equal(explicitRemoteOllama.configured, true);
    assert.equal(explicitRemoteOllama.endpoint, 'https://ollama.internal:11434');

    const bareQuery = resolveProviderConfiguration({
      env: { ORIVOX_PROVIDER: 'ollama', OLLAMA_HOST: 'http://localhost:11434?' },
    });
    assert.equal(bareQuery.configured, false);

    const unknown = resolveProviderConfiguration({
      env: { ORIVOX_PROVIDER: 'future-provider' },
    });
    assert.equal(unknown.configured, false);
    assert.match(unknown.issues[0] ?? '', /Unknown reasoning provider/);
  });
});

describe('workspace provider configuration', () => {
  it('validates and clones supported non-secret settings', () => {
    const validated = validateWorkspace(
      workspace({
        name: 'openai',
        model: 'gpt-test',
        endpoint: 'https://example.test/v1',
        timeoutMs: 2_000,
        retry: { maxAttempts: 2, baseDelayMs: 20 },
        credentialEnv: 'OPENAI_API_KEY',
      })
    );
    assert.deepEqual(validated.provider, {
      name: 'openai',
      model: 'gpt-test',
      endpoint: 'https://example.test/v1',
      timeoutMs: 2_000,
      retry: { maxAttempts: 2, baseDelayMs: 20 },
      credentialEnv: 'OPENAI_API_KEY',
    });
  });

  it('rejects secret fields and malformed provider settings', async (t) => {
    const invalidProviders: Array<[string, unknown]> = [
      ['non-object', 'openai'],
      ['unknown field', { name: 'openai', apiKey: 'must-not-be-stored' }],
      ['missing name', {}],
      ['invalid name', { name: 'bad_name' }],
      ['blank model', { name: 'openai', model: ' ' }],
      ['blank endpoint', { name: 'openai', endpoint: '' }],
      ['small timeout', { name: 'openai', timeoutMs: 99 }],
      ['large timeout', { name: 'openai', timeoutMs: 300_001 }],
      ['bad credential reference', { name: 'openai', credentialEnv: 'BAD-NAME' }],
      ['non-object retry', { name: 'openai', retry: true }],
      [
        'unknown retry field',
        { name: 'openai', retry: { maxAttempts: 1, baseDelayMs: 0, jitter: true } },
      ],
      [
        'bad retry attempts',
        { name: 'openai', retry: { maxAttempts: 0, baseDelayMs: 0 } },
      ],
      [
        'bad retry delay',
        { name: 'openai', retry: { maxAttempts: 1, baseDelayMs: 10_001 } },
      ],
    ];
    for (const [name, provider] of invalidProviders) {
      await t.test(name, () => {
        assert.throws(
          () => validateWorkspace({ ...workspace(), provider }),
          /Workspace provider/
        );
      });
    }
  });
});

describe('provider registry', () => {
  it('lists built-ins and creates configured providers', () => {
    const registry = createProviderRegistry();
    assert.deepEqual(
      registry.list().map((entry) => entry.name),
      ['noop', 'openai', 'ollama', 'groq']
    );
    assert.equal(registry.has('OPENAI'), true);

    const openaiConfig = resolveProviderConfiguration({
      env: { ORIVOX_PROVIDER: 'openai', OPENAI_API_KEY: 'key' },
    });
    const provider = registry.create(openaiConfig, {
      OPENAI_API_KEY: 'key',
    });
    assert.equal(provider.name, 'openai');
    assert.equal(provider.isAvailable(), true);
  });

  it('supports additional providers and rejects duplicate registrations', async () => {
    let receivedCredential: string | undefined;
    const descriptor: ProviderDescriptor = {
      name: 'future',
      description: 'Future provider',
      create: (_configuration, credential) => {
        receivedCredential = credential;
        return {
        name: 'future',
        isAvailable: () => true,
        analyze: async () => ({ result: 'future', provider: 'future', meta: {} }),
        };
      },
    };
    const registry = createProviderRegistry([descriptor]);
    const configuration = resolveProviderConfiguration({
      workspace: workspace({
        name: 'future',
        model: 'future-model',
        endpoint: 'https://future.example/api',
        credentialEnv: 'FUTURE_API_KEY',
      }),
      env: { FUTURE_API_KEY: 'future-secret' },
      supportedProviders: registry.list().map((entry) => entry.name),
      credentialEnvironments: { future: 'FUTURE_API_KEY' },
    });
    const provider = registry.create(configuration, {
      FUTURE_API_KEY: 'future-secret',
      UNRELATED_SECRET: 'must-not-be-passed',
    });
    assert.equal(configuration.endpoint, 'https://future.example/api');
    assert.equal(configuration.credentialEnv, 'FUTURE_API_KEY');
    assert.equal(receivedCredential, 'future-secret');
    assert.equal((await provider.analyze({ task: 'x', context: '' })).result, 'future');

    assert.throws(
      () => createProviderRegistry([{ ...descriptor, name: 'noop' }]),
      /already registered/
    );
    assert.throws(
      () => createProviderRegistry([{ ...descriptor, name: 'bad_name' }]),
      /invalid identifier/
    );
  });

  it('returns a classified unavailable adapter for invalid selection', async () => {
    const registry = createProviderRegistry();
    const configuration = resolveProviderConfiguration({
      env: { ORIVOX_PROVIDER: 'missing' },
    });
    const provider = registry.create(configuration, {});

    assert.equal(provider.name, 'missing');
    assert.equal(provider.isAvailable(), false);
    await assert.rejects(
      provider.analyze({ task: 'x', context: '' }),
      (error: unknown) =>
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'NOT_CONFIGURED'
    );
  });
});
