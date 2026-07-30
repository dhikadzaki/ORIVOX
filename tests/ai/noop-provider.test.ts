import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { resolveAiConfig } from '../../src/ai/config/ai-config.js';
import { AiNoopProvider, AiProviderError } from '../../src/ai/provider/index.js';

const config = resolveAiConfig({ provider: { name: 'noop', temperature: 0.3, topP: 1, maxTokens: 100, timeoutMs: 100, retry: { maxAttempts: 1, baseDelayMs: 0 } } });

describe('AiNoopProvider', () => {
  it('has name noop', () => {
    const p = new AiNoopProvider(config);
    assert.equal(p.name, 'noop');
  });

  it('has empty capabilities', () => {
    const p = new AiNoopProvider(config);
    assert.deepEqual(p.getCapabilities(), []);
  });

  it('isAvailable returns true', () => {
    const p = new AiNoopProvider(config);
    assert.equal(p.isAvailable(), true);
  });

  it('health check returns configured: false', async () => {
    const p = new AiNoopProvider(config);
    const h = await p.health();
    assert.equal(h.available, true);
    assert.equal(h.configured, false);
    assert.equal(h.provider, 'noop');
  });

  it('chat throws NOT_CONFIGURED', async () => {
    const p = new AiNoopProvider(config);
    try {
      await p.chat({ messages: [{ role: 'user', content: 'test' }], config });
      assert.fail('Expected error');
    } catch (err) {
      assert(err instanceof AiProviderError);
      assert.equal(err.code, 'NOT_CONFIGURED');
    }
  });

  it('does not make network calls', () => {
    const p = new AiNoopProvider(config);
    assert.equal(p.getCapabilities().length, 0);
  });
});
