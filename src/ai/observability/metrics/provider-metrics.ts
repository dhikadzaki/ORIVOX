import { OBSERVABILITY_EVENT_NAMES, type ObservabilityEvent } from '../events/index.js';
import type { TimelineEntry, TimelineSnapshot } from '../timeline/index.js';
import type { ProviderMetrics } from './metrics.types.js';

const stringFrom = (record: Readonly<Record<string, unknown>> | undefined, key: string): string | undefined => {
  const value = record?.[key];
  return typeof value === 'string' ? value : undefined;
};

const numberFrom = (record: Readonly<Record<string, unknown>> | undefined, key: string): number | undefined => {
  const value = record?.[key];
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
};

const booleanFrom = (record: Readonly<Record<string, unknown>> | undefined, key: string): boolean | undefined => {
  const value = record?.[key];
  return typeof value === 'boolean' ? value : undefined;
};

const payloads = (events: readonly ObservabilityEvent[] | undefined, name: string): readonly Readonly<Record<string, unknown>>[] =>
  Object.freeze((events ?? []).filter((event) => event.name === name).map((event) => event.payload));

const entrySummary = (timeline: TimelineSnapshot, name: string): Readonly<Record<string, unknown>> | undefined =>
  timeline.entries.find((entry: TimelineEntry) => entry.eventName === name)?.summary;

export const buildProviderMetrics = (timeline: TimelineSnapshot, events?: readonly ObservabilityEvent[]): ProviderMetrics => {
  const completedPayload = payloads(events, OBSERVABILITY_EVENT_NAMES.PROVIDER_COMPLETED)[0];
  const failedPayload = payloads(events, OBSERVABILITY_EVENT_NAMES.PROVIDER_FAILED)[0] ?? payloads(events, OBSERVABILITY_EVENT_NAMES.PROVIDER_TIMEOUT)[0];
  const resolvedPayload = payloads(events, OBSERVABILITY_EVENT_NAMES.PROVIDER_RESOLVED)[0];
  const completedSummary = entrySummary(timeline, OBSERVABILITY_EVENT_NAMES.PROVIDER_COMPLETED);
  const failedSummary = entrySummary(timeline, OBSERVABILITY_EVENT_NAMES.PROVIDER_FAILED) ?? entrySummary(timeline, OBSERVABILITY_EVENT_NAMES.PROVIDER_TIMEOUT);
  const resolvedSummary = entrySummary(timeline, OBSERVABILITY_EVENT_NAMES.PROVIDER_RESOLVED);
  const providerStage = timeline.stages.find((stage) => stage.stageId === 'execute-provider');
  const resolved = resolvedPayload !== undefined || resolvedSummary !== undefined;
  const executed = providerStage !== undefined && providerStage.status !== 'skipped' || completedPayload !== undefined || failedPayload !== undefined || completedSummary !== undefined || failedSummary !== undefined;
  const providerId = stringFrom(completedPayload, 'providerId') ?? stringFrom(failedPayload, 'providerId') ?? stringFrom(resolvedPayload, 'providerId') ?? stringFrom(completedSummary, 'providerId') ?? stringFrom(failedSummary, 'providerId') ?? stringFrom(resolvedSummary, 'providerId');
  const modelId = stringFrom(completedPayload, 'modelId') ?? stringFrom(completedSummary, 'modelId');
  const latencyMs = numberFrom(completedPayload, 'durationMs') ?? numberFrom(completedSummary, 'durationMs') ?? providerStage?.durationMs;
  const finishReason = stringFrom(completedPayload, 'finishReason') ?? stringFrom(completedSummary, 'finishReason');
  const requestId = stringFrom(completedPayload, 'requestId') ?? stringFrom(completedSummary, 'requestId');
  const failureCode = stringFrom(failedPayload, 'code') ?? stringFrom(failedSummary, 'code') ?? providerStage?.failureCode;
  const success = booleanFrom(completedPayload, 'success') ?? booleanFrom(completedSummary, 'success') ?? false;
  const retryCount = numberFrom(completedPayload, 'retryCount') ?? numberFrom(completedSummary, 'retryCount') ?? timeline.entries.filter((entry) => entry.eventName === OBSERVABILITY_EVENT_NAMES.PROVIDER_RETRY).length;
  return Object.freeze({
    availability: !executed ? 'not-applicable' as const : providerId === undefined ? 'unavailable' as const : 'available' as const,
    ...(providerId === undefined ? {} : { providerId }),
    ...(modelId === undefined ? {} : { modelId }),
    resolved,
    executed,
    ...(latencyMs === undefined ? {} : { latencyMs }),
    retryCount,
    timedOut: booleanFrom(failedPayload, 'timeout') ?? booleanFrom(failedSummary, 'timeout') ?? timeline.status === 'timed-out',
    failed: failedPayload !== undefined || failedSummary !== undefined || providerStage?.status === 'failed' || providerStage?.status === 'timed-out',
    ...(finishReason === undefined ? {} : { finishReason }),
    ...(requestId === undefined ? {} : { requestId }),
    warningCount: timeline.entries.filter((entry) => entry.category === 'provider' && entry.severity === 'warning').length,
    ...(failureCode === undefined ? {} : { failureCode }),
    success,
    status: !executed ? 'unavailable' : providerId === undefined ? 'unavailable' : success ? 'complete' : failedPayload !== undefined || failedSummary !== undefined ? 'partial' : 'partial',
    metadata: Object.freeze({}),
  } satisfies ProviderMetrics);
};
