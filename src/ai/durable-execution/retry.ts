import { DEFAULT_DURABLE_RETRY_POLICY, type DurableRetryPolicy } from './models.js';

export const resolveDurableRetryDelayMs = (attempt: number, policy: DurableRetryPolicy = DEFAULT_DURABLE_RETRY_POLICY): number => {
  if (!Number.isInteger(attempt) || attempt < 1) return 0;
  if (policy.backoffStrategy === 'none') return 0;
  const multiplier = policy.backoffStrategy === 'exponential' ? 2 ** Math.max(0, attempt - 1) : 1;
  return Math.min(policy.maxDelayMs, policy.baseDelayMs * multiplier);
};

export const shouldRetryDurableError = (details: Readonly<{
  attempt: number;
  errorCode: string;
  policy?: DurableRetryPolicy;
}>): boolean => {
  const policy = details.policy ?? DEFAULT_DURABLE_RETRY_POLICY;
  if (details.errorCode === 'AUTHORIZATION_ERROR' || details.errorCode === 'VALIDATION_ERROR') return false;
  if (details.attempt >= policy.maxAttempts) return false;
  return policy.retryableErrorCodes.includes(details.errorCode);
};
