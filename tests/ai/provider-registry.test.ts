import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { resolveAiConfig } from '../../src/ai/config/ai-config.js';
import { createAiProviderRegistry, AiProviderError } from '../../src/ai/provider/index.js';
import type { AiProvider, AiProviderCapability, AiRequest, AiResponse } from '../../src/ai/provider/index.js';

const dummyProvider = (name: string, capabilities: AiProviderCapability[] = ['chat']): AiProvider => ({
  name,
  config: resolveAiConfig(),
  isAvailable: () => true,
  getCapabilities: () => capabilities,
  health: async () => ({ available: true, configured: true, provider: name, capabilities }),
  chat: async (_r: AiRequest): Promise<AiResponse> => ({
    content: `${name} response`,
    provider: name,
  }),
});

describe('AI provider registry', () => {
  it('registers a provider', () => {
    const registry = createAiProviderRegistry();
    registry.register({ name: 'test', description: 'test', capabilities: ['chat'], factory: (_c) => dummyProvider('test') });
    assert(registry.get('test'));
  });

  it('retrieves registered descriptor', () => {
    const registry = createAiProviderRegistry();
    registry.register({ name: 'test', description: 'desc', capabilities: ['chat', 'streaming'], factory: (_c) => dummyProvider('test') });
    const d = registry.get('test');
    assert(d);
    assert.equal(d.description, 'desc');
    assert.deepEqual(d.capabilities, ['chat', 'streaming']);
  });

  it('lists all registered providers', () => {
    const registry = createAiProviderRegistry();
    registry.register({ name: 'a', description: '', capabilities: [], factory: (_c) => dummyProvider('a') });
    registry.register({ name: 'b', description: '', capabilities: [], factory: (_c) => dummyProvider('b') });
    assert.equal(registry.list().length, 2);
  });

  it('creates a provider from factory', () => {
    const registry = createAiProviderRegistry();
    registry.register({ name: 'test', description: '', capabilities: ['chat'], factory: (_c) => dummyProvider('test') });
    const config = resolveAiConfig({ provider: { name: 'test', temperature: 0.3, topP: 1, maxTokens: 100, timeoutMs: 100, retry: { maxAttempts: 1, baseDelayMs: 0 } } });
    const provider = registry.create(config);
    assert.equal(provider.name, 'test');
  });

  it('rejects duplicate registration', () => {
    const registry = createAiProviderRegistry();
    registry.register({ name: 'dup', description: '', capabilities: [], factory: (_c) => dummyProvider('dup') });
    assert.throws(
      () => registry.register({ name: 'dup', description: '', capabilities: [], factory: (_c) => dummyProvider('dup') }),
      AiProviderError
    );
  });

  it('rejects creation of unknown provider', () => {
    const registry = createAiProviderRegistry();
    const config = resolveAiConfig({ provider: { name: 'unknown', temperature: 0.3, topP: 1, maxTokens: 100, timeoutMs: 100, retry: { maxAttempts: 1, baseDelayMs: 0 } } });
    assert.throws(
      () => registry.create(config),
      AiProviderError
    );
  });

  it('preserves descriptor immutability from registry get', () => {
    const registry = createAiProviderRegistry();
    registry.register({ name: 'test', description: 'original', capabilities: ['chat'], factory: (_c) => dummyProvider('test') });
    const d = registry.get('test');
    assert(d);
    d.capabilities.push('streaming');
    assert.equal(registry.get('test')?.capabilities.length, 1);
  });

  it('isolates separate registry instances', () => {
    const r1 = createAiProviderRegistry();
    const r2 = createAiProviderRegistry();
    r1.register({ name: 'a', description: '', capabilities: [], factory: (_c) => dummyProvider('a') });
    assert.equal(r2.list().length, 0);
  });
});
