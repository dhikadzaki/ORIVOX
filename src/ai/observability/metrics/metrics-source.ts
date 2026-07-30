import type { ObservabilityEvent } from '../events/index.js';
import type { TimelineSnapshot } from '../timeline/index.js';
import { MetricsError } from './metrics-errors.js';
import type { MetricsBuildInput, MetricsBuildOptions } from './metrics.types.js';

export const isTimelineSnapshot = (value: unknown): value is TimelineSnapshot =>
  typeof value === 'object' && value !== null && 'executionId' in value && 'executionSpan' in value && 'stages' in value && 'entries' in value;

export const normalizeMetricsBuildInput = (
  input: MetricsBuildInput | TimelineSnapshot,
  options: MetricsBuildOptions = {}
): MetricsBuildInput => {
  if (isTimelineSnapshot(input)) {
    return Object.freeze({
      timeline: input,
      ...(options.events === undefined ? {} : { events: options.events }),
      ...(options.policy === undefined ? {} : { policy: options.policy }),
      ...(options.metadata === undefined ? {} : { metadata: options.metadata }),
      ...(options.createdAt === undefined ? {} : { createdAt: options.createdAt }),
    });
  }
  if (typeof input !== 'object' || input === null || !isTimelineSnapshot(input.timeline)) {
    throw new MetricsError({ code: 'METRICS_TIMELINE_REQUIRED', message: 'Metrics build input requires a TimelineSnapshot.' });
  }
  return input;
};

export const selectExecutionEvents = (
  timeline: TimelineSnapshot,
  events: readonly ObservabilityEvent[] | undefined
): { readonly selectedEvents?: readonly ObservabilityEvent[]; readonly mismatch: boolean; readonly executionCount: number } => {
  if (events === undefined) return Object.freeze({ mismatch: false, executionCount: 0 });
  const executionIds = new Set(events.map((event) => event.executionId));
  const selectedEvents = Object.freeze([...events].filter((event) => event.executionId === timeline.executionId).sort((left, right) => left.sequence - right.sequence));
  return Object.freeze({
    selectedEvents,
    mismatch: [...executionIds].some((executionId) => executionId !== timeline.executionId),
    executionCount: executionIds.size,
  });
};
