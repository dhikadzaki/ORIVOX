import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  getProviderStatus,
  listProviders,
  testProviderConnection,
} from '../../src/application/commands/providerCommand.js';
import { createCommandContext } from '../../src/application/commandContext.js';
import { reasonWithFallback } from '../../src/application/reasoning/reasonWithFallback.js';
import {
  ProviderError,
  ReasoningProvider,
  serializeProviderError,
} from '../../src/core/reasoning/engine.js';
import { resolveProviderConfiguration } from '../../src/infrastructure/config/providerConfig.js';
import { createNoopProvider } from '../../src/infrastructure/providers/noopProvider.js';
import { createProviderRegistry } from '../../src/infrastructure/providers/providerRegistry.js';

const repository = {
  exists: async () => false,
  load: async () => null,
  save: async () => undefined,
  initialize: async () => {
    throw new Error('not used');
  },
  summarize: async () => ({
    initialized: false,
    path: '/test',
    name: null,
    exists: false,
  }),
};

const contextWith = (provider: ReasoningProvider) =>
  createCommandContext({
    version: '0.1.0',
    cwd: '/test',
    workspaceRepository: repository,
    provider,
  });

describe('reasoning fallback', () => {
  it('uses deterministic mode explicitly for Noop', async () => {
    const diagnostics: string[] = [];
    const outcome = await reasonWithFallback({
      provider: createNoopProvider(),
      request: { task: 'x', context: '' },
      deterministic: () => 'deterministic answer',
      recordDiagnostic: (diagnostic) => diagnostics.push(diagnostic.message),
    });

    assert.equal(outcome.response.result, 'deterministic answer');
    assert.equal(outcome.response.provider, 'deterministic');
    assert.equal(outcome.response.source, 'deterministic');
    assert.equal(outcome.response.deterministic, true);
    assert.equal(outcome.warnings.length, 1);
    assert.equal(diagnostics.length, 1);
  });

  it('returns normalized AI reasoning without invoking fallback', async () => {
    let deterministicCalls = 0;
    const provider: ReasoningProvider = {
      name: 'test-ai',
      isAvailable: () => true,
      analyze: async () => ({
        result: 'AI answer',
        provider: 'test-ai',
        meta: { safe: true },
      }),
    };
    const outcome = await reasonWithFallback({
      provider,
      request: { task: 'x', context: 'explicit' },
      deterministic: () => {
        deterministicCalls += 1;
        return 'fallback';
      },
    });

    assert.equal(outcome.response.source, 'ai');
    assert.equal(outcome.response.deterministic, false);
    assert.equal(outcome.warnings.length, 0);
    assert.equal(deterministicCalls, 0);
  });

  it('classifies provider failure and clearly marks deterministic fallback', async () => {
    const provider: ReasoningProvider = {
      name: 'test-ai',
      isAvailable: () => true,
      analyze: async () => {
        throw new ProviderError({
          provider: 'test-ai',
          code: 'RATE_LIMITED',
          message: 'Safe rate-limit message.',
          retryable: true,
          status: 429,
        });
      },
    };
    const outcome = await reasonWithFallback({
      provider,
      request: { task: 'x', context: '' },
      deterministic: async () => 'fallback answer',
    });

    assert.equal(outcome.response.source, 'deterministic-fallback');
    assert.equal(outcome.response.provider, 'deterministic');
    assert.equal(outcome.response.fallbackError?.code, 'RATE_LIMITED');
    assert.equal(outcome.response.meta.attemptedProvider, 'test-ai');
    assert.match(outcome.warnings[0] ?? '', /deterministic fallback/);
  });

  it('serializes unknown failures without exposing their raw message', () => {
    const error = serializeProviderError(new Error('apiKey=super-secret'));
    assert.deepEqual(error, {
      code: 'PROVIDER_INTERNAL',
      provider: 'unknown',
      message: 'The reasoning provider failed unexpectedly.',
      retryable: false,
    });

    const providerError = serializeProviderError(
      new ProviderError({
        code: 'PROVIDER_INTERNAL',
        provider: 'extension',
        message: 'clientSecret=super-secret',
        retryable: false,
      })
    );
    assert.equal(providerError.message.includes('super-secret'), false);
    assert.match(providerError.message, /internal failure/);
    assert.equal(providerError.provider, 'extension');

    const unsafeProvider = serializeProviderError(
      new ProviderError({
        code: 'PROVIDER_INTERNAL',
        provider: 'secret\u001b[31m',
        message: 'hidden',
        retryable: false,
      })
    );
    assert.equal(unsafeProvider.provider, 'unknown');
  });
});

describe('provider application commands', () => {
  it('lists registry providers and returns local status without connectivity', () => {
    const registry = createProviderRegistry();
    const configuration = resolveProviderConfiguration({ env: {} });
    const context = createCommandContext({
      ...contextWith(createNoopProvider()),
      providerRegistry: registry,
      providerConfiguration: configuration,
    });

    const providers = listProviders(context);
    assert.equal(providers.length, 4);
    assert.equal(providers.find((provider) => provider.name === 'noop')?.selected, true);
    assert.equal(getProviderStatus(context).connectivity, 'not-tested');
  });

  it('uses a safe fallback status for embedding contexts', () => {
    const status = getProviderStatus(contextWith(createNoopProvider()));
    assert.equal(status.configuration.name, 'noop');
    assert.equal(status.configuration.configured, false);
  });

  it('tests connectivity only when explicitly requested', async () => {
    let calls = 0;
    const provider: ReasoningProvider = {
      name: 'connected',
      isAvailable: () => true,
      analyze: async () => ({ result: 'x', provider: 'connected', meta: {} }),
      testConnection: async () => {
        calls += 1;
        return {
          available: true,
          connectivity: 'reachable',
          message: 'Connected.',
        };
      },
    };
    assert.equal(getProviderStatus(contextWith(provider)).connectivity, 'not-tested');
    const tested = await testProviderConnection(contextWith(provider));
    assert.equal(tested.success, true);
    assert.equal(tested.connectivity, 'reachable');
    assert.equal(calls, 1);
  });

  it('returns safe classified connection failures and handles no test adapter', async () => {
    const failing: ReasoningProvider = {
      name: 'failing',
      isAvailable: () => true,
      analyze: async () => ({ result: 'x', provider: 'failing', meta: {} }),
      testConnection: async () => {
        throw new ProviderError({
          code: 'AUTHENTICATION_FAILED',
          provider: 'failing',
          message: 'Authentication failed.',
          retryable: false,
        });
      },
    };
    const failed = await testProviderConnection(contextWith(failing));
    assert.equal(failed.success, false);
    assert.equal(failed.error?.code, 'AUTHENTICATION_FAILED');

    const noTest = await testProviderConnection(contextWith(createNoopProvider()));
    assert.equal(noTest.success, false);
    assert.match(noTest.message, /deterministic reasoning remains available/);

    const registry = createProviderRegistry();
    const invalidConfiguration = resolveProviderConfiguration({
      env: { ORIVOX_PROVIDER: 'unknown-provider' },
    });
    const invalid = await testProviderConnection(
      contextWith(registry.create(invalidConfiguration, {}))
    );
    assert.equal(invalid.error?.code, 'NOT_CONFIGURED');
  });
});
