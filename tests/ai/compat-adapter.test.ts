import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { resolveAiConfig } from '../../src/ai/config/ai-config.js';
import { wrapReasoningProvider, AiProviderError } from '../../src/ai/provider/index.js';
import type { ReasoningProvider } from '../../src/core/reasoning/engine.js';

const config = resolveAiConfig({ provider: { name: 'compat-test', temperature: 0.3, topP: 1, maxTokens: 100, timeoutMs: 5000, retry: { maxAttempts: 1, baseDelayMs: 0 } } });

const makeInner = (overrides: Partial<ReasoningProvider> = {}): ReasoningProvider => ({
  name: 'compat-test',
  isAvailable: () => true,
  analyze: async () => ({
    result: 'compat response',
    provider: 'compat-test',
    meta: {},
  }),
  ...overrides,
});

describe('ReasoningCompatAdapter', () => {
  it('wraps a ReasoningProvider and returns chat response', async () => {
    const inner = makeInner();
    const adapter = wrapReasoningProvider(inner, config);
    const response = await adapter.chat({
      messages: [{ role: 'user', content: 'hello' }],
      config,
    });
    assert.equal(response.content, 'compat response');
    assert.equal(response.provider, 'compat-test');
  });

  it('forwards provider name and capabilities', () => {
    const inner = makeInner();
    const adapter = wrapReasoningProvider(inner, config);
    assert.equal(adapter.name, 'compat-test');
    assert(adapter.getCapabilities().includes('chat'));
  });

  it('reports health via inner healthCheck', async () => {
    const inner = makeInner({
      healthCheck: async () => ({ available: true, message: 'ok', model: 'test-model' }),
    });
    const adapter = wrapReasoningProvider(inner, config);
    const health = await adapter.health();
    assert.equal(health.available, true);
    assert.equal(health.model, 'test-model');
  });

  it('wraps inner provider errors', async () => {
    const inner = makeInner({
      analyze: async () => { throw new Error('inner failure'); },
    });
    const adapter = wrapReasoningProvider(inner, config);
    await assert.rejects(
      () => adapter.chat({ messages: [{ role: 'user', content: 'x' }], config }),
      AiProviderError
    );
  });
});
