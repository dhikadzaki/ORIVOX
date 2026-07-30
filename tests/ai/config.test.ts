import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import {
  DEFAULT_AI_CONFIG,
  resolveAiConfig,
  validateAiConfig,
  mergeAiConfig,
  AiConfigError,
} from '../../src/ai/config/index.js';

const ORIGINAL_ENV = { ...process.env };

afterEach(() => {
  Object.assign(process.env, ORIGINAL_ENV);
  // Clean up AI env vars
  for (const key of Object.keys(process.env)) {
    if (key.startsWith('ORIVOX_AI_')) delete process.env[key];
  }
});

describe('AI config defaults', () => {
  it('default provider is noop', () => {
    const config = resolveAiConfig();
    assert.equal(config.provider.name, 'noop');
  });

  it('default temperature is 0.3', () => {
    const config = resolveAiConfig();
    assert.equal(config.provider.temperature, 0.3);
  });

  it('default topP is 1.0', () => {
    assert.equal(resolveAiConfig().provider.topP, 1.0);
  });

  it('default maxTokens is 2048', () => {
    assert.equal(resolveAiConfig().provider.maxTokens, 2048);
  });

  it('default timeout is 30000', () => {
    assert.equal(resolveAiConfig().provider.timeoutMs, 30000);
  });

  it('default enrichment is disabled', () => {
    assert.equal(resolveAiConfig().enrichment.enabled, false);
  });
});

describe('AI config validation', () => {
  it('accepts valid config', () => {
    const config = validateAiConfig({
      provider: {
        name: 'test',
        temperature: 0.5,
        topP: 0.9,
        maxTokens: 1000,
        timeoutMs: 10000,
        retry: { maxAttempts: 3, baseDelayMs: 100 },
      },
    });
    assert.equal(config.provider.name, 'test');
  });

  it('rejects invalid temperature', () => {
    assert.throws(
      () => validateAiConfig({
        provider: { name: 't', temperature: 3, topP: 1, maxTokens: 100, timeoutMs: 100, retry: { maxAttempts: 1, baseDelayMs: 0 } },
      }),
      AiConfigError
    );
  });

  it('rejects invalid topP', () => {
    assert.throws(
      () => validateAiConfig({
        provider: { name: 't', temperature: 0.5, topP: 1.5, maxTokens: 100, timeoutMs: 100, retry: { maxAttempts: 1, baseDelayMs: 0 } },
      }),
      AiConfigError
    );
  });

  it('rejects negative maxTokens', () => {
    assert.throws(
      () => validateAiConfig({
        provider: { name: 't', temperature: 0.5, topP: 1, maxTokens: -1, timeoutMs: 100, retry: { maxAttempts: 1, baseDelayMs: 0 } },
      }),
      AiConfigError
    );
  });

  it('rejects oversized timeout', () => {
    assert.throws(
      () => validateAiConfig({
        provider: { name: 't', temperature: 0.5, topP: 1, maxTokens: 100, timeoutMs: 999999, retry: { maxAttempts: 1, baseDelayMs: 0 } },
      }),
      AiConfigError
    );
  });

  it('rejects unknown top-level fields', () => {
    assert.throws(
      () => validateAiConfig({
        provider: { name: 't', temperature: 0.5, topP: 1, maxTokens: 100, timeoutMs: 100, retry: { maxAttempts: 1, baseDelayMs: 0 } },
        unknownField: true,
      }),
      AiConfigError
    );
  });

  it('rejects empty provider name', () => {
    assert.throws(
      () => validateAiConfig({
        provider: { name: '', temperature: 0.5, topP: 1, maxTokens: 100, timeoutMs: 100, retry: { maxAttempts: 1, baseDelayMs: 0 } },
      }),
      AiConfigError
    );
  });
});

describe('AI config resolution', () => {
  it('programmatic override beats defaults', () => {
    const config = resolveAiConfig({ provider: { name: 'openai', temperature: 0.7, topP: 1, maxTokens: 500, timeoutMs: 5000, retry: { maxAttempts: 1, baseDelayMs: 0 } } });
    assert.equal(config.provider.name, 'openai');
    assert.equal(config.provider.temperature, 0.7);
  });

  it('environment variable beats defaults', () => {
    process.env.ORIVOX_AI_PROVIDER = 'ollama';
    process.env.ORIVOX_AI_MODEL = 'llama3.2';
    const config = resolveAiConfig();
    assert.equal(config.provider.name, 'ollama');
    assert.equal(config.provider.model, 'llama3.2');
  });

  it('programmatic override beats environment', () => {
    process.env.ORIVOX_AI_PROVIDER = 'ollama';
    const config = resolveAiConfig({ provider: { name: 'openai', temperature: 0.3, topP: 1, maxTokens: 100, timeoutMs: 100, retry: { maxAttempts: 1, baseDelayMs: 0 } } });
    assert.equal(config.provider.name, 'openai');
  });

  it('reads ORIVOX_AI_TEMPERATURE from env', () => {
    process.env.ORIVOX_AI_TEMPERATURE = '0.8';
    const config = resolveAiConfig();
    assert.equal(config.provider.temperature, 0.8);
  });

  it('reads ORIVOX_AI_MAX_TOKENS from env', () => {
    process.env.ORIVOX_AI_MAX_TOKENS = '4096';
    assert.equal(resolveAiConfig().provider.maxTokens, 4096);
  });
});

describe('AI config merge', () => {
  it('partial override keeps defaults', () => {
    const merged = mergeAiConfig(DEFAULT_AI_CONFIG, {
      provider: { name: 'custom', temperature: 0.5, topP: 1, maxTokens: 100, timeoutMs: 100, retry: { maxAttempts: 1, baseDelayMs: 0 } },
    });
    assert.equal(merged.provider.name, 'custom');
    assert.equal(merged.provider.temperature, 0.5);
    assert.equal(merged.provider.topP, 1.0);
  });
});
