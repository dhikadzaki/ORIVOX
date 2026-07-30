import { OBSERVABILITY_EVENT_NAMES, type ObservabilityEvent } from '../events/index.js';
import type { TimelineSnapshot } from '../timeline/index.js';
import type { FallbackMetrics } from './metrics.types.js';

export const buildFallbackMetrics = (timeline: TimelineSnapshot, events?: readonly ObservabilityEvent[]): FallbackMetrics => {
  const activationCount = Math.max(
    timeline.entries.filter((entry) => entry.eventName === OBSERVABILITY_EVENT_NAMES.EXECUTION_FALLBACK_ACTIVATED).length,
    (events ?? []).filter((event) => event.name === OBSERVABILITY_EVENT_NAMES.EXECUTION_FALLBACK_ACTIVATED).length
  );
  const activated = timeline.fallback?.activated ?? activationCount > 0;
  return Object.freeze({
    availability: activated ? 'available' as const : 'not-applicable' as const,
    activated,
    activationCount,
    ...(timeline.fallback?.timestamp === undefined ? {} : { firstActivatedAt: timeline.fallback.timestamp }),
    ...(timeline.fallback?.reason === undefined ? {} : { reasonCode: timeline.fallback.reason, reason: timeline.fallback.reason }),
    ...(timeline.fallback?.failedStage === undefined ? {} : { failedStage: timeline.fallback.failedStage }),
    ...(timeline.fallback?.degradedMode === undefined ? {} : { degradedMode: timeline.fallback.degradedMode }),
    ...(timeline.fallback?.retryable === undefined ? {} : { retryable: timeline.fallback.retryable }),
    completedAfterFallback: activated && (timeline.status === 'fallback-completed' || timeline.status === 'completed-with-warnings' || timeline.status === 'completed'),
    terminalStatus: timeline.status,
    warningCount: activated ? 1 : 0,
    summary: timeline.fallback?.summary ?? Object.freeze({}),
  });
};
