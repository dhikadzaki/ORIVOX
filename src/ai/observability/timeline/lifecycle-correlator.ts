import { OBSERVABILITY_EVENT_NAMES } from '../events/index.js';
import type { TimelineEntry, TimelineFallback, TimelineSafeMetadata } from './timeline.types.js';

const stringValue = (entry: TimelineEntry | undefined, key: string): string | undefined => {
  const value = entry?.summary[key];
  return typeof value === 'string' ? value : undefined;
};

const booleanValue = (entry: TimelineEntry | undefined, key: string): boolean | undefined => {
  const value = entry?.summary[key];
  return typeof value === 'boolean' ? value : undefined;
};

export const createFallbackTimeline = (entries: readonly TimelineEntry[]): TimelineFallback | undefined => {
  const fallback = entries.find((entry) => entry.eventName === OBSERVABILITY_EVENT_NAMES.EXECUTION_FALLBACK_ACTIVATED);
  if (fallback === undefined) return undefined;
  const summary: TimelineSafeMetadata = Object.freeze({
    ...(stringValue(fallback, 'reason') === undefined ? {} : { reason: stringValue(fallback, 'reason') }),
    ...(stringValue(fallback, 'stage') === undefined ? {} : { failedStage: stringValue(fallback, 'stage') }),
    ...(booleanValue(fallback, 'retryable') === undefined ? {} : { retryable: booleanValue(fallback, 'retryable') }),
    degradedMode: 'deterministic-fallback',
  });
  return Object.freeze({
    activated: true,
    eventId: fallback.eventId,
    sequence: fallback.sequence,
    timestamp: fallback.timestamp,
    ...(stringValue(fallback, 'reason') === undefined ? {} : { reason: stringValue(fallback, 'reason') }),
    ...(stringValue(fallback, 'stage') === undefined ? {} : { failedStage: stringValue(fallback, 'stage') }),
    ...(booleanValue(fallback, 'retryable') === undefined ? {} : { retryable: booleanValue(fallback, 'retryable') }),
    degradedMode: 'deterministic-fallback',
    summary,
  });
};

export const componentEventsForStage = (entries: readonly TimelineEntry[], stageId: string): readonly TimelineEntry[] =>
  Object.freeze(entries.filter((entry) => entry.stageId === stageId && entry.type !== 'stage-lifecycle'));
