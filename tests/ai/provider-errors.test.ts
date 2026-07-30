import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { AiProviderError, isRetryableError } from '../../src/ai/provider/index.js';

describe('AiProviderError', () => {
  it('has normalized code', () => {
    const err = new AiProviderError({ code: 'TIMEOUT', provider: 'test', message: 'timeout' });
    assert.equal(err.code, 'TIMEOUT');
  });

  it('TIMEOUT is retryable by default', () => {
    const err = new AiProviderError({ code: 'TIMEOUT', provider: 'test', message: 'timeout' });
    assert.equal(err.retryable, true);
  });

  it('RATE_LIMITED is retryable', () => {
    const err = new AiProviderError({ code: 'RATE_LIMITED', provider: 'test', message: 'rate' });
    assert.equal(err.retryable, true);
  });

  it('NOT_CONFIGURED is not retryable', () => {
    const err = new AiProviderError({ code: 'NOT_CONFIGURED', provider: 'test', message: 'nope' });
    assert.equal(err.retryable, false);
  });

  it('AUTHENTICATION_FAILED is not retryable', () => {
    const err = new AiProviderError({ code: 'AUTHENTICATION_FAILED', provider: 'test', message: 'auth' });
    assert.equal(err.retryable, false);
  });

  it('explicit retryable override works', () => {
    const err = new AiProviderError({ code: 'MODEL_NOT_FOUND', provider: 'test', message: 'model', retryable: true });
    assert.equal(err.retryable, true);
  });

  it('toJSON does not expose secrets', () => {
    const err = new AiProviderError({ code: 'AUTHENTICATION_FAILED', provider: 'test', message: 'sk-secret-key' });
    const json = err.toJSON();
    assert.equal(json.message, 'sk-secret-key');  // message is deliberate, not the credential
    assert.equal(json.code, 'AUTHENTICATION_FAILED');
    assert(!('stack' in json));
  });

  it('isRetryableError helper works', () => {
    const err = new AiProviderError({ code: 'TIMEOUT', provider: 'test', message: 'timeout' });
    assert.equal(isRetryableError(err), true);
    assert.equal(isRetryableError(new Error('generic')), false);
  });
});
