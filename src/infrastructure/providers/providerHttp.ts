import { setTimeout as delay } from 'node:timers/promises';

import {
  ProviderError,
  ProviderErrorCode,
} from '../../core/reasoning/engine.js';
import { ProviderRetryPolicy } from '../config/providerConfig.js';

export type FetchLike = typeof globalThis.fetch;

export const MAX_PROVIDER_RESPONSE_BYTES = 1_048_576;
export const MAX_PROVIDER_REQUEST_BYTES = 262_144;

interface JsonRequestOptions {
  provider: string;
  url: string;
  init: RequestInit;
  timeoutMs: number;
  retry: ProviderRetryPolicy;
  fetch: FetchLike;
  signal?: AbortSignal;
  notFoundCode?: ProviderErrorCode;
  maxResponseBytes?: number;
}

const providerError = (
  provider: string,
  code: ProviderErrorCode,
  message: string,
  retryable: boolean,
  status?: number
): ProviderError =>
  new ProviderError({
    provider,
    code,
    message,
    retryable,
    ...(status === undefined ? {} : { status }),
  });

const readBoundedText = async (
  response: Response,
  provider: string,
  maxBytes: number
): Promise<string> => {
  const declaredLength = Number(response.headers.get('content-length'));
  if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
    await response.body?.cancel();
    throw providerError(
      provider,
      'INVALID_RESPONSE',
      'The provider response exceeded the allowed size.',
      false
    );
  }
  if (!response.body) return '';

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const chunk = await reader.read();
    if (chunk.done) break;
    total += chunk.value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw providerError(
        provider,
        'INVALID_RESPONSE',
        'The provider response exceeded the allowed size.',
        false
      );
    }
    chunks.push(chunk.value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
};

const classifyHttpError = (
  provider: string,
  status: number,
  body: string,
  notFoundCode: ProviderErrorCode
): ProviderError => {
  if (status === 401 || status === 403) {
    return providerError(
      provider,
      'AUTHENTICATION_FAILED',
      `Authentication with ${provider} failed. Verify the configured credential.`,
      false,
      status
    );
  }
  if (status === 408 || status === 504) {
    return providerError(
      provider,
      'TIMEOUT',
      `${provider} did not respond before the request timeout.`,
      true,
      status
    );
  }
  if (status === 429) {
    return providerError(
      provider,
      'RATE_LIMITED',
      `${provider} rate-limited the request. Retry later or adjust the retry policy.`,
      true,
      status
    );
  }
  const normalizedBody = body.toLowerCase();
  if (
    status === 404 ||
    (status === 400 &&
      normalizedBody.includes('model') &&
      (normalizedBody.includes('not found') || normalizedBody.includes('unsupported')))
  ) {
    const code = status === 404 ? notFoundCode : 'UNSUPPORTED_MODEL';
    return providerError(
      provider,
      code,
      code === 'UNSUPPORTED_MODEL'
        ? `The configured model is not supported by ${provider}.`
        : `The ${provider} endpoint could not be reached.`,
      false,
      status
    );
  }
  if (status >= 500) {
    return providerError(
      provider,
      'PROVIDER_INTERNAL',
      `${provider} reported an internal service failure.`,
      true,
      status
    );
  }
  if (status >= 400 && status < 500) {
    return providerError(
      provider,
      'INVALID_REQUEST',
      `${provider} rejected the request as invalid.`,
      false,
      status
    );
  }
  return providerError(
    provider,
    'PROVIDER_INTERNAL',
    `${provider} returned an unexpected HTTP status.`,
    false,
    status
  );
};

const makeRequest = async (options: JsonRequestOptions): Promise<unknown> => {
  const controller = new AbortController();
  let timedOut = false;
  const timeout = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, options.timeoutMs);
  const abort = (): void => controller.abort();
  if (options.signal?.aborted) abort();
  else options.signal?.addEventListener('abort', abort, { once: true });

  try {
    let response: Response;
    try {
      response = await options.fetch(options.url, {
        ...options.init,
        redirect: 'error',
        signal: controller.signal,
      });
    } catch {
      if (controller.signal.aborted) {
        throw providerError(
          options.provider,
          'TIMEOUT',
          timedOut
            ? `${options.provider} did not respond before the request timeout.`
            : `${options.provider} request was cancelled.`,
          timedOut
        );
      }
      throw providerError(
        options.provider,
        'ENDPOINT_UNREACHABLE',
        `The ${options.provider} endpoint is unreachable.`,
        true
      );
    }

    const body = await readBoundedText(
      response,
      options.provider,
      options.maxResponseBytes ?? MAX_PROVIDER_RESPONSE_BYTES
    );
    if (!response.ok) {
      throw classifyHttpError(
        options.provider,
        response.status,
        body,
        options.notFoundCode ?? 'ENDPOINT_UNREACHABLE'
      );
    }
    if (body.trim().length === 0) {
      throw providerError(
        options.provider,
        'INVALID_RESPONSE',
        `${options.provider} returned an empty response.`,
        false
      );
    }
    try {
      return JSON.parse(body) as unknown;
    } catch {
      throw providerError(
        options.provider,
        'INVALID_RESPONSE',
        `${options.provider} returned malformed JSON.`,
        false
      );
    }
  } catch (error) {
    if (error instanceof ProviderError) throw error;
    if (controller.signal.aborted) {
      throw providerError(
        options.provider,
        'TIMEOUT',
        timedOut
          ? `${options.provider} did not respond before the request timeout.`
          : `${options.provider} request was cancelled.`,
        timedOut
      );
    }
    throw providerError(
      options.provider,
      'INVALID_RESPONSE',
      `${options.provider} response could not be read.`,
      false
    );
  } finally {
    clearTimeout(timeout);
    options.signal?.removeEventListener('abort', abort);
  }
};

export const requestJson = async (
  options: JsonRequestOptions
): Promise<unknown> => {
  let lastError: ProviderError | undefined;
  for (let attempt = 1; attempt <= options.retry.maxAttempts; attempt += 1) {
    try {
      return await makeRequest(options);
    } catch (error) {
      if (!(error instanceof ProviderError)) {
        throw providerError(
          options.provider,
          'PROVIDER_INTERNAL',
          `${options.provider} failed unexpectedly.`,
          false
        );
      }
      lastError = error;
      if (!error.retryable || attempt === options.retry.maxAttempts) throw error;
      try {
        await delay(options.retry.baseDelayMs * attempt, undefined, {
          signal: options.signal,
        });
      } catch {
        throw providerError(
          options.provider,
          'TIMEOUT',
          `${options.provider} request was cancelled.`,
          false
        );
      }
    }
  }
  throw lastError ??
    providerError(
      options.provider,
      'PROVIDER_INTERNAL',
      `${options.provider} failed unexpectedly.`,
      false
    );
};

export const assertRequestSize = (
  provider: string,
  serializedBody: string
): void => {
  if (new TextEncoder().encode(serializedBody).byteLength > MAX_PROVIDER_REQUEST_BYTES) {
    throw providerError(
      provider,
      'INVALID_REQUEST',
      'The explicitly composed provider request exceeded the allowed size.',
      false
    );
  }
};

export const joinProviderUrl = (endpoint: string, path: string): string =>
  `${endpoint.replace(/\/$/, '')}/${path.replace(/^\//, '')}`;
