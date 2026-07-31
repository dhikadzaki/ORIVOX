import { OBSERVABILITY_EVENT_NAMES, type ObservabilityEvent } from '../events/index.js';
import type { TimelineSnapshot } from '../timeline/index.js';
import type { RetryMetrics } from './metrics.types.js';

const numberFrom = (record: Readonly<Record<string, unknown>> | undefined, key: string): number | undefined => {
  const value = record?.[key];
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
};

export const buildRetryMetrics = (timeline: TimelineSnapshot, events?: readonly ObservabilityEvent[]): RetryMetrics => {
  const providerRetryEvents = (events ?? []).filter((event) => event.name === OBSERVABILITY_EVENT_NAMES.PROVIDER_RETRY).length || timeline.entries.filter((entry) => entry.eventName === OBSERVABILITY_EVENT_NAMES.PROVIDER_RETRY).length;
  const providerCompleted = (events ?? []).find((event) => event.name === OBSERVABILITY_EVENT_NAMES.PROVIDER_COMPLETED)?.payload;
  const providerRetries = Math.max(providerRetryEvents, numberFrom(providerCompleted, 'retryCount') ?? 0);
  const parserRecoveries = (events ?? []).filter((event) => event.name === OBSERVABILITY_EVENT_NAMES.PARSER_RECOVERED).length || timeline.entries.filter((entry) => entry.eventName === OBSERVABILITY_EVENT_NAMES.PARSER_RECOVERED).length;
  const retryCount = providerRetries + parserRecoveries;
  const providerFailed = timeline.entries.some((entry) => entry.eventName === OBSERVABILITY_EVENT_NAMES.PROVIDER_FAILED || entry.eventName === OBSERVABILITY_EVENT_NAMES.PROVIDER_TIMEOUT);
  return Object.freeze({
    availability: retryCount === 0 ? 'not-applicable' as const : 'available' as const,
    totalRetryCount: retryCount,
    providerRetryCount: providerRetries,
    parserRecoveryCount: parserRecoveries,
    successfulRetryCount: retryCount > 0 && !providerFailed ? retryCount : 0,
    failedRetryCount: retryCount > 0 && providerFailed ? retryCount : 0,
    retryExhausted: providerFailed && retryCount > 0,
    retryableFailureObserved: timeline.entries.some((entry) => entry.summary.retryable === true),
    providerRetries,
    parserRecoveries,
    retryCount,
    retrySuccess: retryCount > 0 && !providerFailed,
    retryFailure: retryCount > 0 && providerFailed,
    summary: Object.freeze({}),
  });
};
