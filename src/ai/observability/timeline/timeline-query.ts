import type { ObservabilityEventCategory } from '../events/index.js';
import type { ObservabilityEventName } from '../events/index.js';
import type { StageSpan, TimelineEntry, TimelineSnapshot } from './timeline.types.js';

export const getEntryByEventId = (timeline: TimelineSnapshot, eventId: string): TimelineEntry | undefined =>
  timeline.entries.find((entry) => entry.eventId === eventId);

export const getEntriesByEventName = (timeline: TimelineSnapshot, eventName: ObservabilityEventName): readonly TimelineEntry[] =>
  Object.freeze(timeline.entries.filter((entry) => entry.eventName === eventName));

export const getEntriesByCategory = (timeline: TimelineSnapshot, category: ObservabilityEventCategory): readonly TimelineEntry[] =>
  Object.freeze(timeline.entries.filter((entry) => entry.category === category));

export const getStageById = (timeline: TimelineSnapshot, stageId: string): StageSpan | undefined =>
  timeline.stages.find((stage) => stage.stageId === stageId);

export const getFailedStages = (timeline: TimelineSnapshot): readonly StageSpan[] =>
  Object.freeze(timeline.stages.filter((stage) => stage.status === 'failed' || stage.status === 'cancelled' || stage.status === 'timed-out'));

export const getSkippedStages = (timeline: TimelineSnapshot): readonly StageSpan[] =>
  Object.freeze(timeline.stages.filter((stage) => stage.status === 'skipped'));

export const getLongestStage = (timeline: TimelineSnapshot): StageSpan | undefined =>
  timeline.stages.reduce<StageSpan | undefined>((longest, stage) => {
    if (stage.durationMs === undefined) return longest;
    if (longest?.durationMs === undefined) return stage;
    return stage.durationMs > longest.durationMs ? stage : longest;
  }, undefined);

export const getTerminalEntry = (timeline: TimelineSnapshot): TimelineEntry | undefined =>
  timeline.executionSpan.endEventId === undefined ? undefined : getEntryByEventId(timeline, timeline.executionSpan.endEventId);

export const getFallbackEntry = (timeline: TimelineSnapshot): TimelineEntry | undefined =>
  timeline.fallback?.eventId === undefined ? undefined : getEntryByEventId(timeline, timeline.fallback.eventId);

export const getEntriesBetweenSequences = (
  timeline: TimelineSnapshot,
  startSequence: number,
  endSequence: number
): readonly TimelineEntry[] =>
  Object.freeze(timeline.entries.filter((entry) => entry.sequence >= startSequence && entry.sequence <= endSequence));
