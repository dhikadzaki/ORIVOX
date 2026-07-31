import { AiProviderError } from './provider-errors.js';
import type { AiProvider } from './provider.types.js';

// ─── Timeout helper ──────────────────────────────

export const withTimeout = <T>(
  promise: Promise<T>,
  timeoutMs: number,
  provider: string,
  signal?: AbortSignal
): Promise<T> => {
  const controller = new AbortController();

  const timeoutId = setTimeout(() => {
    controller.abort();
  }, timeoutMs);

  const handleAbort = (): void => {
    controller.abort();
  };

  if (signal !== undefined) {
    if (signal.aborted) {
      clearTimeout(timeoutId);
      return Promise.reject(new AiProviderError({
        code: 'CANCELLED',
        provider,
        message: 'Request was cancelled before execution.',
      }));
    }
    signal.addEventListener('abort', handleAbort, { once: true });
  }

  const race = Promise.race([
    promise,
    new Promise<never>((_, reject) => {
      controller.signal.addEventListener('abort', () => {
        reject(new AiProviderError({
          code: 'TIMEOUT',
          provider,
          message: `Provider did not respond within ${timeoutMs}ms.`,
          retryable: true,
        }));
      }, { once: true });
    }),
  ]);

  return race.finally(() => {
    clearTimeout(timeoutId);
    if (signal !== undefined) {
      signal.removeEventListener('abort', handleAbort);
    }
  });
};

// ─── Retry helper ────────────────────────────────

export const withRetry = async <T>(
  fn: (attempt: number) => Promise<T>,
  options: {
    maxAttempts: number;
    baseDelayMs: number;
    provider: string;
    signal?: AbortSignal;
  }
): Promise<T> => {
  const { maxAttempts, baseDelayMs, provider, signal } = options;
  let lastError: unknown;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    if (signal?.aborted === true) {
      throw new AiProviderError({
        code: 'CANCELLED',
        provider,
        message: 'Retry cancelled.',
      });
    }

    try {
      return await fn(attempt);
    } catch (error) {
      lastError = error;

      if (!isRetryable(error)) {
        throw error;
      }

      if (attempt < maxAttempts - 1) {
        const delay = baseDelayMs * (attempt + 1);
        if (signal !== undefined && signal.aborted) break;
        await new Promise<void>((resolve) => {
          const id = setTimeout(resolve, delay);
          if (signal !== undefined) {
            signal.addEventListener('abort', () => { clearTimeout(id); resolve(); }, { once: true });
          }
        });
      }
    }
  }

  if (lastError instanceof Error) throw lastError;
  throw new AiProviderError({
    code: 'PROVIDER_ERROR',
    provider,
    message: 'All retry attempts failed.',
    retryable: false,
  });
};

export const isRetryable = (error: unknown): boolean => {
  if (error instanceof AiProviderError) return error.retryable;
  return false;
};

// ─── Abstract base for convenience ───────────────

export abstract class AbstractAiProvider implements AiProvider {
  abstract readonly name: string;
  abstract readonly config: import('../config/ai-config.types.js').AiConfig;

  abstract getCapabilities(): import('./provider.types.js').AiProviderCapability[];

  isAvailable(): boolean {
    return true;
  }

  abstract health(): Promise<import('./provider.types.js').AiProviderHealth>;
  abstract chat(request: import('./provider.types.js').AiRequest): Promise<import('./provider.types.js').AiResponse>;
}
