import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { AiProviderError, withRetry, withTimeout } from '../../src/ai/provider/index.js';

const PROVIDER = 'test-provider';

describe('withRetry', () => {
  it('succeeds on first attempt', async () => {
    let calls = 0;
    const result = await withRetry(
      async () => {
        calls += 1;
        return 'ok';
      },
      { maxAttempts: 3, baseDelayMs: 5, provider: PROVIDER }
    );
    assert.equal(result, 'ok');
    assert.equal(calls, 1);
  });

  it('retries retryable errors within limit', async () => {
    let calls = 0;
    const result = await withRetry(
      async () => {
        calls += 1;
        if (calls < 3) throw new AiProviderError({ code: 'TIMEOUT', provider: PROVIDER, message: 'timeout', retryable: true });
        return 'recovered';
      },
      { maxAttempts: 3, baseDelayMs: 5, provider: PROVIDER }
    );
    assert.equal(result, 'recovered');
    assert.equal(calls, 3);
  });

  it('does not retry non-retryable errors', async () => {
    let calls = 0;
    await assert.rejects(
      withRetry(
        async () => {
          calls += 1;
          throw new AiProviderError({ code: 'NOT_CONFIGURED', provider: PROVIDER, message: 'nope' });
        },
        { maxAttempts: 3, baseDelayMs: 5, provider: PROVIDER }
      ),
      AiProviderError
    );
    assert.equal(calls, 1);
  });

  it('throws after retry exhaustion', async () => {
    let calls = 0;
    await assert.rejects(
      withRetry(
        async () => {
          calls += 1;
          throw new AiProviderError({ code: 'TIMEOUT', provider: PROVIDER, message: 'timeout', retryable: true });
        },
        { maxAttempts: 2, baseDelayMs: 5, provider: PROVIDER }
      ),
      (err: unknown) => err instanceof AiProviderError && err.code === 'TIMEOUT'
    );
    assert.equal(calls, 2);
  });

  it('stops retrying on cancellation', async () => {
    const controller = new AbortController();
    let calls = 0;
    controller.abort();
    await assert.rejects(
      withRetry(
        async () => {
          calls += 1;
          throw new AiProviderError({ code: 'TIMEOUT', provider: PROVIDER, message: 'timeout', retryable: true });
        },
        { maxAttempts: 3, baseDelayMs: 5, provider: PROVIDER, signal: controller.signal }
      ),
      (err: unknown) => err instanceof AiProviderError && err.code === 'CANCELLED'
    );
    assert.equal(calls, 0);
  });
});

describe('withTimeout', () => {
  it('resolves before timeout', async () => {
    const result = await withTimeout(
      Promise.resolve('fast'),
      100,
      PROVIDER
    );
    assert.equal(result, 'fast');
  });

  it('rejects on timeout', async () => {
    await assert.rejects(
      withTimeout(
        new Promise((resolve) => setTimeout(resolve, 500)),
        10,
        PROVIDER
      ),
      (err: unknown) => err instanceof AiProviderError && err.code === 'TIMEOUT'
    );
  });

  it('rejects on cancellation before execution', async () => {
    const controller = new AbortController();
    controller.abort();
    await assert.rejects(
      withTimeout(
        Promise.resolve('done'),
        100,
        PROVIDER,
        controller.signal
      ),
      (err: unknown) => err instanceof AiProviderError && err.code === 'CANCELLED'
    );
  });
});
