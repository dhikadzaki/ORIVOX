import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  ProviderError,
  ProviderErrorCode,
} from '../../../src/core/reasoning/engine.js';
import { createOllamaReasoningProvider } from '../../../src/infrastructure/providers/ollamaProvider.js';
import { createOpenAIReasoningProvider } from '../../../src/infrastructure/providers/openaiProvider.js';
import {
  FetchLike,
  MAX_PROVIDER_REQUEST_BYTES,
} from '../../../src/infrastructure/providers/providerHttp.js';

const retry = { maxAttempts: 1, baseDelayMs: 0 };

const expectCode = async (
  operation: Promise<unknown>,
  code: ProviderErrorCode
): Promise<void> => {
  await assert.rejects(operation, (error: unknown) => {
    assert(error instanceof ProviderError);
    assert.equal(error.code, code);
    assert(!error.message.includes('test-secret'));
    return true;
  });
};

describe('OpenAI reasoning provider', () => {
  it('maps requests and successful responses without leaking vendor objects', async () => {
    let requestUrl = '';
    let requestInit: RequestInit | undefined;
    const fetch: FetchLike = async (input, init) => {
      requestUrl = String(input);
      requestInit = init;
      return new Response(
        JSON.stringify({
          model: 'gpt-test-2026',
          choices: [
            {
              message: { content: 'Mapped answer' },
              finish_reason: 'stop',
              vendor_only: 'not exposed',
            },
          ],
          usage: {
            prompt_tokens: 4,
            completion_tokens: 2,
            total_tokens: 6,
          },
        }),
        { status: 200 }
      );
    };
    const provider = createOpenAIReasoningProvider({
      model: 'gpt-test',
      endpoint: 'https://openai.example/v1',
      apiKey: 'test-secret',
      timeoutMs: 1_000,
      retry,
      fetch,
    });

    const response = await provider.analyze({
      task: 'Evaluate design',
      context: 'Explicit context only',
      repository: 'repository-canary',
      memory: 'memory-canary',
    } as Parameters<typeof provider.analyze>[0]);

    assert.equal(requestUrl, 'https://openai.example/v1/chat/completions');
    assert.equal(requestInit?.redirect, 'error');
    assert.equal(
      new Headers(requestInit?.headers).get('authorization'),
      'Bearer test-secret'
    );
    const body = JSON.parse(String(requestInit?.body)) as {
      model: string;
      messages: Array<{ content: string }>;
    };
    assert.deepEqual(body, {
      model: 'gpt-test',
      messages: [
        {
          role: 'user',
          content:
            'Task:\nEvaluate design\n\nContext:\nExplicit context only',
        },
      ],
      stream: false,
    });
    assert.equal(String(requestInit?.body).includes('repository-canary'), false);
    assert.equal(String(requestInit?.body).includes('memory-canary'), false);
    assert.deepEqual(response, {
      result: 'Mapped answer',
      provider: 'openai',
      model: 'gpt-test-2026',
      deterministic: false,
      source: 'ai',
      usage: { inputTokens: 4, outputTokens: 2, totalTokens: 6 },
      finishReason: 'stop',
      meta: {},
    });
  });

  it('reports local health and missing credentials without making a request', async () => {
    let calls = 0;
    const provider = createOpenAIReasoningProvider({
      model: 'gpt-test',
      endpoint: 'https://openai.example/v1',
      timeoutMs: 100,
      retry,
      fetch: (async () => {
        calls += 1;
        return new Response('{}');
      }) as FetchLike,
    });

    assert.equal(provider.isAvailable(), false);
    assert.equal((await provider.healthCheck?.())?.connectivity, 'not-tested');
    await expectCode(
      provider.analyze({ task: 'x', context: '' }),
      'MISSING_CREDENTIALS'
    );
    await expectCode(provider.testConnection?.() ?? Promise.resolve(), 'MISSING_CREDENTIALS');
    assert.equal(calls, 0);
  });

  it('classifies authentication, model, rate-limit, and internal failures', async (t) => {
    const cases: Array<[string, number, string, ProviderErrorCode]> = [
      ['authentication', 401, '{}', 'AUTHENTICATION_FAILED'],
      ['unsupported model', 404, '{}', 'UNSUPPORTED_MODEL'],
      ['model in bad request', 400, '{"error":"model not found"}', 'UNSUPPORTED_MODEL'],
      ['rate limit', 429, '{}', 'RATE_LIMITED'],
      ['internal failure', 500, '{}', 'PROVIDER_INTERNAL'],
      ['rejected request', 422, '{}', 'INVALID_REQUEST'],
      ['gateway timeout', 504, '{}', 'TIMEOUT'],
    ];
    for (const [name, status, body, code] of cases) {
      await t.test(name, async () => {
        const provider = createOpenAIReasoningProvider({
          model: 'gpt-test',
          endpoint: 'https://openai.example/v1',
          apiKey: 'test-secret',
          timeoutMs: 1_000,
          retry,
          fetch: (async () => new Response(body, { status })) as FetchLike,
        });
        await expectCode(provider.analyze({ task: 'x', context: '' }), code);
      });
    }
  });

  it('classifies timeout, network failure, malformed and oversized responses', async (t) => {
    const providerFor = (fetch: FetchLike, timeoutMs = 1_000) =>
      createOpenAIReasoningProvider({
        model: 'gpt-test',
        endpoint: 'https://openai.example/v1',
        apiKey: 'test-secret',
        timeoutMs,
        retry,
        fetch,
      });

    await t.test('network failure', async () => {
      const provider = providerFor((async () => {
        throw new TypeError('network included test-secret');
      }) as FetchLike);
      await expectCode(
        provider.analyze({ task: 'x', context: '' }),
        'ENDPOINT_UNREACHABLE'
      );
    });
    await t.test('timeout', async () => {
      const fetch = ((_input: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener(
            'abort',
            () => reject(new DOMException('aborted', 'AbortError')),
            { once: true }
          );
        })) as FetchLike;
      const provider = providerFor(fetch, 5);
      await expectCode(provider.analyze({ task: 'x', context: '' }), 'TIMEOUT');
    });
    await t.test('streamed body timeout', async () => {
      const fetch = ((_input: RequestInfo | URL, init?: RequestInit) => {
        const stream = new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(new TextEncoder().encode('{"choices":['));
            init?.signal?.addEventListener(
              'abort',
              () => controller.error(new DOMException('aborted', 'AbortError')),
              { once: true }
            );
          },
        });
        return Promise.resolve(new Response(stream));
      }) as FetchLike;
      const provider = providerFor(fetch, 5);
      await expectCode(provider.analyze({ task: 'x', context: '' }), 'TIMEOUT');
    });
    await t.test('malformed JSON', async () => {
      const provider = providerFor(
        (async () => new Response('{bad-json')) as FetchLike
      );
      await expectCode(
        provider.analyze({ task: 'x', context: '' }),
        'INVALID_RESPONSE'
      );
    });
    await t.test('missing generated text', async () => {
      const provider = providerFor(
        (async () => new Response('{"choices":[]}')) as FetchLike
      );
      await expectCode(
        provider.analyze({ task: 'x', context: '' }),
        'INVALID_RESPONSE'
      );
    });
    await t.test('oversized body', async () => {
      const provider = providerFor(
        (async () =>
          new Response('{}', {
            headers: { 'content-length': '2000000' },
          })) as FetchLike
      );
      await expectCode(
        provider.analyze({ task: 'x', context: '' }),
        'INVALID_RESPONSE'
      );
    });
    await t.test('oversized chunked body', async () => {
      const fetch = (async () => {
        const stream = new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(new Uint8Array(600_000));
            controller.enqueue(new Uint8Array(600_000));
            controller.close();
          },
        });
        return new Response(stream);
      }) as FetchLike;
      const provider = providerFor(fetch);
      await expectCode(
        provider.analyze({ task: 'x', context: '' }),
        'INVALID_RESPONSE'
      );
    });
    await t.test('oversized explicit request', async () => {
      const provider = providerFor(
        (async () => new Response('{}')) as FetchLike
      );
      await expectCode(
        provider.analyze({
          task: 'x'.repeat(MAX_PROVIDER_REQUEST_BYTES + 1),
          context: '',
        }),
        'INVALID_REQUEST'
      );
    });
  });

  it('retries retryable failures and exposes an explicit connection test', async () => {
    let calls = 0;
    const provider = createOpenAIReasoningProvider({
      model: 'gpt-test',
      endpoint: 'https://openai.example/v1',
      apiKey: 'test-secret',
      timeoutMs: 1_000,
      retry: { maxAttempts: 2, baseDelayMs: 0 },
      fetch: (async (input, init) => {
        calls += 1;
        if (calls === 1) throw new TypeError('offline');
        if (String(input).endsWith('/models')) {
          assert.equal(init?.body, undefined);
          return new Response('{"data":[]}');
        }
        return new Response(
          '{"choices":[{"message":{"content":"retried"}}]}'
        );
      }) as FetchLike,
    });

    assert.equal(
      (await provider.analyze({ task: 'x', context: '' })).result,
      'retried'
    );
    assert.equal((await provider.testConnection?.())?.connectivity, 'reachable');
    assert.equal(calls, 3);
  });

  it('normalizes cancellation during retry backoff', async () => {
    const controller = new AbortController();
    const provider = createOpenAIReasoningProvider({
      model: 'gpt-test',
      endpoint: 'https://openai.example/v1',
      apiKey: 'test-secret',
      timeoutMs: 1_000,
      retry: { maxAttempts: 2, baseDelayMs: 1_000 },
      fetch: (async () => {
        throw new TypeError('offline');
      }) as FetchLike,
    });
    const analysis = provider.analyze({
      task: 'x',
      context: '',
      signal: controller.signal,
    });
    setTimeout(() => controller.abort(), 5);
    await expectCode(analysis, 'TIMEOUT');
  });
});

describe('Ollama reasoning provider', () => {
  it('uses the local API and maps generated text and usage', async () => {
    const urls: string[] = [];
    let requestBody = '';
    const provider = createOllamaReasoningProvider({
      model: 'llama-test',
      endpoint: 'http://127.0.0.1:11434',
      timeoutMs: 1_000,
      retry,
      fetch: (async (input, init) => {
        urls.push(String(input));
        if (String(input).endsWith('/api/tags')) {
          assert.equal(init?.body, undefined);
          return new Response('{"models":[]}');
        }
        requestBody = String(init?.body);
        return new Response(
          JSON.stringify({
            response: 'Local answer',
            model: 'llama-test:latest',
            done_reason: 'stop',
            prompt_eval_count: 3,
            eval_count: 5,
          })
        );
      }) as FetchLike,
    });

    assert.equal(provider.isAvailable(), true);
    assert.equal((await provider.healthCheck?.())?.connectivity, 'not-tested');
    const response = await provider.analyze({ task: 'Plan', context: 'Context' });
    assert.equal(urls[0], 'http://127.0.0.1:11434/api/generate');
    assert.equal((JSON.parse(requestBody) as { model: string }).model, 'llama-test');
    assert.equal(response.result, 'Local answer');
    assert.equal(response.model, 'llama-test:latest');
    assert.deepEqual(response.usage, {
      inputTokens: 3,
      outputTokens: 5,
      totalTokens: 8,
    });
    assert.equal(response.finishReason, 'stop');
    assert.equal((await provider.testConnection?.())?.connectivity, 'reachable');
    assert.equal(urls[1], 'http://127.0.0.1:11434/api/tags');
  });

  it('rejects malformed Ollama response shapes', async () => {
    const provider = createOllamaReasoningProvider({
      model: 'llama-test',
      endpoint: 'http://127.0.0.1:11434',
      timeoutMs: 1_000,
      retry,
      fetch: (async () => new Response('{"response":""}')) as FetchLike,
    });
    await expectCode(
      provider.analyze({ task: 'x', context: '' }),
      'INVALID_RESPONSE'
    );
  });
});
