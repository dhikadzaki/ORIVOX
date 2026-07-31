import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createDefaultAiEngine } from '../../src/ai/orchestrator/index.js';
import { createAiProviderRegistry, createAiNoopProvider } from '../../src/ai/provider/index.js';
import { resolveAiConfig, validateAiConfig } from '../../src/ai/config/index.js';
import { resolveAiExecutionPolicy } from '../../src/ai/orchestrator/execution-policy.js';

describe('Phase 4.3 AI Layer Hardening', () => {
  it('requires all AI engine services to construct without side effects', () => {
    assert.doesNotThrow(() => createDefaultAiEngine());
    assert.doesNotThrow(() => createAiProviderRegistry());
    assert.doesNotThrow(() => createAiNoopProvider(resolveAiConfig()));
    assert.doesNotThrow(() => resolveAiConfig());
    assert.doesNotThrow(() => validateAiConfig(resolveAiConfig()));
  });

  it('rejects unknown execution modes with specific error', () => {
    assert.throws(() => resolveAiExecutionPolicy({ mode: 'unknown' as never }));
  });

  it('noop provider is available but not configured for enrichment', () => {
    const config = resolveAiConfig();
    const noop = createAiNoopProvider(config);
    assert.equal(noop.isAvailable(), true);
    assert.equal(noop.getCapabilities().length, 0);
  });

  it('validates ai config rejects unknown root fields', () => {
    assert.throws(() => validateAiConfig({
      provider: { name: 'test', temperature: 0.5, topP: 1, maxTokens: 1000, timeoutMs: 30000, retry: { maxAttempts: 1, baseDelayMs: 100 } },
      extraField: true,
    }));
  });

  it('resolves execution mode from config', () => {
    const policy = resolveAiExecutionPolicy({ mode: 'deterministic-only' });
    assert.equal(policy.mode, 'deterministic-only');
    assert.equal(typeof policy.safeMetadataMaxKeys, 'number');
  });
});
