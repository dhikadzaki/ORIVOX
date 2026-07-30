import { OBSERVABILITY_EVENT_NAME_SET, type ObservabilityEvent } from '../events/index.js';
import { correlateEvents } from './event-correlator.js';
import { createExecutionSpan } from './execution-span.js';
import { createFallbackTimeline } from './lifecycle-correlator.js';
import { createStageSpans } from './stage-span.js';
import { createTimelineEntry } from './timeline-entry.js';
import { TimelineError, toTimelineError } from './timeline-errors.js';
import { resolveTimelinePolicy } from './timeline-policy.js';
import { CANONICAL_STAGE_ORDER } from './timeline-status.js';
import { createTimelineSnapshot } from './timeline-snapshot.js';
import { createTimelineWarning, parseTimelineTimestamp, pushWarningByMode } from './timeline-validator.js';
import type { TimelineBuildOptions, TimelineBuildResult, TimelineBuilder, TimelineEntry, TimelinePolicy, TimelineWarning } from './timeline.types.js';

const nowIso = (): string => new Date().toISOString();

const validateEntries = (entries: readonly TimelineEntry[], policy: TimelinePolicy, warnings: TimelineWarning[]): void => {
  let previousTimestamp: number | undefined;
  for (const entry of entries) {
    if (!OBSERVABILITY_EVENT_NAME_SET.has(entry.eventName) && !policy.allowUnknownEvents) {
      throw new TimelineError({ code: 'TIMELINE_INPUT_INVALID', message: 'Timeline contains an unknown event.', executionId: entry.executionId, eventId: entry.eventId, sequence: entry.sequence });
    }
    if (!OBSERVABILITY_EVENT_NAME_SET.has(entry.eventName) && policy.allowUnknownEvents) {
      warnings.push(createTimelineWarning({
        code: 'TIMELINE_UNKNOWN_EVENT',
        message: 'Timeline contains an unknown event.',
        executionId: entry.executionId,
        eventId: entry.eventId,
        sequence: entry.sequence,
      }));
    }
    const parsed = parseTimelineTimestamp(entry.timestamp, warnings, policy, {
      executionId: entry.executionId,
      eventId: entry.eventId,
      sequence: entry.sequence,
    });
    if (parsed !== undefined && previousTimestamp !== undefined && parsed < previousTimestamp) {
      pushWarningByMode(warnings, policy.timestampValidationMode, 'TIMELINE_TIMESTAMP_INVALID', createTimelineWarning({
        code: 'TIMELINE_TIMESTAMP_OUT_OF_ORDER',
        message: 'Timeline timestamp order differs from sequence order.',
        executionId: entry.executionId,
        eventId: entry.eventId,
        sequence: entry.sequence,
      }));
    }
    if (parsed !== undefined) previousTimestamp = parsed;
  }
};

const validateCanonicalStageOrder = (entries: readonly TimelineEntry[], policy: TimelinePolicy, warnings: TimelineWarning[]): void => {
  let previousOrder = -1;
  for (const entry of entries) {
    if (entry.type !== 'stage-lifecycle' || entry.stageId === undefined) continue;
    const order = CANONICAL_STAGE_ORDER.indexOf(entry.stageId as typeof CANONICAL_STAGE_ORDER[number]);
    if (order === -1) continue;
    if (order < previousOrder) {
      pushWarningByMode(warnings, policy.duplicateStageMode, 'TIMELINE_STAGE_LIFECYCLE_INVALID', createTimelineWarning({
        code: 'TIMELINE_STAGE_ORDER_INVALID',
        message: 'Stage lifecycle event order violates canonical AI pipeline order.',
        executionId: entry.executionId,
        eventId: entry.eventId,
        stageId: entry.stageId,
        sequence: entry.sequence,
      }));
    }
    previousOrder = Math.max(previousOrder, order);
  }
};

export class DefaultTimelineBuilder implements TimelineBuilder {
  build(events: readonly ObservabilityEvent[], options: TimelineBuildOptions = {}): TimelineBuildResult {
    const policy = resolveTimelinePolicy(options.policy);
    try {
      const correlated = correlateEvents(events, policy, options.executionId);
      const warnings: TimelineWarning[] = [...correlated.warnings];
      const entries = correlated.events
        .filter((event) => policy.includeSystemEvents || event.category !== 'system')
        .filter((event) => policy.includeComponentEvents || event.category === 'execution' || event.category === 'stage' || event.category === 'fallback')
        .map(createTimelineEntry);
      validateEntries(entries, policy, warnings);
      validateCanonicalStageOrder(entries, policy, warnings);
      const executionSpan = createExecutionSpan(correlated.executionId, entries, policy, warnings);
      const stages = createStageSpans(entries, policy, warnings);
      const fallback = createFallbackTimeline(entries);
      const snapshot = createTimelineSnapshot({
        executionId: correlated.executionId,
        executionSpan,
        entries,
        stages,
        fallback,
        warnings,
        createdAt: options.createdAt ?? nowIso(),
        freezeOutput: policy.freezeOutput,
      });
      return Object.freeze({ timeline: snapshot, validation: snapshot.validation, warnings: snapshot.warnings });
    } catch (error) {
      throw toTimelineError(error, {
        code: error instanceof TimelineError ? error.code : 'TIMELINE_BUILD_FAILED',
        message: error instanceof Error ? error.message : 'Timeline build failed.',
        executionId: options.executionId,
      });
    }
  }
}

export const createTimelineBuilder = (): TimelineBuilder => new DefaultTimelineBuilder();
