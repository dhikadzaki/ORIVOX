import { OBSERVABILITY_EVENT_NAMES, type ObservabilityEvent } from '../events/index.js';
import { createMetricWarning, ensureNonNegativeInteger, pushMetricWarningByMode } from './metrics-validator.js';
import type { MetricWarning, MetricsPolicy, TokenMetrics } from './metrics.types.js';

const numberFrom = (record: Readonly<Record<string, unknown>> | undefined, key: string): number | undefined => {
  const value = record?.[key];
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
};

export const buildTokenMetrics = (events?: readonly ObservabilityEvent[]): TokenMetrics => {
  const payload = (events ?? []).find((event) => event.name === OBSERVABILITY_EVENT_NAMES.PROVIDER_COMPLETED)?.payload;
  const inputTokens = numberFrom(payload, 'inputTokens');
  const outputTokens = numberFrom(payload, 'outputTokens');
  const cachedTokens = numberFrom(payload, 'cachedTokens');
  const reasoningTokens = numberFrom(payload, 'reasoningTokens');
  const totalTokens = numberFrom(payload, 'totalTokens');
  const count = [inputTokens, outputTokens, cachedTokens, reasoningTokens, totalTokens].filter((value) => value !== undefined).length;
  return Object.freeze({
    ...(inputTokens === undefined ? {} : { inputTokens }),
    ...(outputTokens === undefined ? {} : { outputTokens }),
    ...(cachedTokens === undefined ? {} : { cachedTokens }),
    ...(reasoningTokens === undefined ? {} : { reasoningTokens }),
    ...(totalTokens === undefined ? {} : { totalTokens }),
    availability: count === 0 ? 'unavailable' : 'available',
    providerReported: totalTokens !== undefined,
    ...(inputTokens !== undefined && outputTokens !== undefined ? { calculatedTotal: inputTokens + outputTokens + (cachedTokens ?? 0) + (reasoningTokens ?? 0) } : {}),
    consistency: 'unknown' as const,
    metadata: Object.freeze({}),
  });
};

export const buildValidatedTokenMetrics = (details: {
  readonly events?: readonly ObservabilityEvent[];
  readonly providerExecuted: boolean;
  readonly executionId: string;
  readonly policy: MetricsPolicy;
  readonly warnings: MetricWarning[];
}): TokenMetrics => {
  if (!details.providerExecuted) {
    return Object.freeze({ availability: 'not-applicable' as const, providerReported: false, consistency: 'not-applicable' as const, metadata: Object.freeze({}) });
  }
  const payload = (details.events ?? []).find((event) => event.name === OBSERVABILITY_EVENT_NAMES.PROVIDER_COMPLETED)?.payload;
  if (payload === undefined) {
    return Object.freeze({ availability: 'unavailable' as const, providerReported: false, consistency: 'unknown' as const, metadata: Object.freeze({}) });
  }
  const inputTokens = ensureNonNegativeInteger({ value: payload.inputTokens, name: 'inputTokens', executionId: details.executionId, category: 'token', warnings: details.warnings, policy: details.policy });
  const outputTokens = ensureNonNegativeInteger({ value: payload.outputTokens, name: 'outputTokens', executionId: details.executionId, category: 'token', warnings: details.warnings, policy: details.policy });
  const cachedInputTokens = ensureNonNegativeInteger({ value: payload.cachedInputTokens ?? payload.cachedTokens, name: 'cachedInputTokens', executionId: details.executionId, category: 'token', warnings: details.warnings, policy: details.policy });
  const cachedOutputTokens = ensureNonNegativeInteger({ value: payload.cachedOutputTokens, name: 'cachedOutputTokens', executionId: details.executionId, category: 'token', warnings: details.warnings, policy: details.policy });
  const reasoningTokens = ensureNonNegativeInteger({ value: payload.reasoningTokens, name: 'reasoningTokens', executionId: details.executionId, category: 'token', warnings: details.warnings, policy: details.policy });
  const totalTokens = ensureNonNegativeInteger({ value: payload.totalTokens, name: 'totalTokens', executionId: details.executionId, category: 'token', warnings: details.warnings, policy: details.policy });
  const calculatedParts = [inputTokens, outputTokens, cachedInputTokens, cachedOutputTokens, reasoningTokens].filter((value): value is number => value !== undefined);
  const calculatedTotal = calculatedParts.length >= 2 ? calculatedParts.reduce((sum, value) => sum + value, 0) : undefined;
  const consistency = totalTokens === undefined || calculatedTotal === undefined
    ? 'unknown'
    : totalTokens === calculatedTotal ? 'consistent' : 'inconsistent';
  if (consistency === 'inconsistent') {
    pushMetricWarningByMode(details.warnings, details.policy.tokenValidationMode, 'METRICS_TOKEN_USAGE_INVALID', createMetricWarning({
      code: 'METRICS_TOKEN_TOTAL_INCONSISTENT',
      message: 'Provider-reported total tokens differ from component token sum.',
      executionId: details.executionId,
      category: 'token',
      metadata: { providerTotalTokens: totalTokens, calculatedTotal },
    }));
  }
  const valueCount = [inputTokens, outputTokens, cachedInputTokens, cachedOutputTokens, reasoningTokens, totalTokens].filter((value) => value !== undefined).length;
  return Object.freeze({
    ...(inputTokens === undefined ? {} : { inputTokens }),
    ...(outputTokens === undefined ? {} : { outputTokens }),
    ...(cachedInputTokens === undefined ? {} : { cachedTokens: cachedInputTokens, cachedInputTokens }),
    ...(cachedOutputTokens === undefined ? {} : { cachedOutputTokens }),
    ...(reasoningTokens === undefined ? {} : { reasoningTokens }),
    ...(totalTokens === undefined ? {} : { totalTokens }),
    providerReported: totalTokens !== undefined,
    ...(calculatedTotal === undefined ? {} : { calculatedTotal }),
    consistency,
    availability: valueCount === 0 ? 'unavailable' as const : 'available' as const,
    metadata: Object.freeze({}),
  });
};
