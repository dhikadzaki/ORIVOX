import { OBSERVABILITY_EVENT_NAMES } from '../events/index.js';
import { TimelineError } from './timeline-errors.js';
import { CANONICAL_STAGE_ORDER, stageStatusFromLifecycle } from './timeline-status.js';
import { createTimelineWarning, durationBetween, pushWarningByMode } from './timeline-validator.js';
import type { StageSpan, TimelineEntry, TimelinePolicy, TimelineSafeMetadata, TimelineWarning } from './timeline.types.js';

const stringValue = (entry: TimelineEntry | undefined, key: string): string | undefined => {
  const value = entry?.summary[key];
  return typeof value === 'string' ? value : undefined;
};

const numberValue = (entry: TimelineEntry | undefined, key: string): number | undefined => {
  const value = entry?.summary[key];
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
};

export const createStageSpans = (
  entries: readonly TimelineEntry[],
  policy: TimelinePolicy,
  warnings: TimelineWarning[]
): readonly StageSpan[] => {
  const stageEvents = entries.filter((entry) => entry.type === 'stage-lifecycle' && entry.stageId !== undefined);
  const byStage = new Map<string, TimelineEntry[]>();
  for (const entry of stageEvents) {
    const stageId = entry.stageId;
    if (stageId === undefined) continue;
    byStage.set(stageId, [...(byStage.get(stageId) ?? []), entry]);
  }
  if (byStage.size > policy.maximumStages) {
    throw new TimelineError({ code: 'TIMELINE_LIMIT_EXCEEDED', message: 'Timeline stage limit exceeded.', metadata: { maximumStages: policy.maximumStages } });
  }
  const spans: StageSpan[] = [];
  for (const [stageId, lifecycle] of byStage.entries()) {
    if (!CANONICAL_STAGE_ORDER.includes(stageId as typeof CANONICAL_STAGE_ORDER[number])) {
      pushWarningByMode(warnings, policy.duplicateStageMode, 'TIMELINE_STAGE_LIFECYCLE_INVALID', createTimelineWarning({
        code: 'TIMELINE_UNKNOWN_STAGE',
        message: 'Timeline contains an unknown stage.',
        executionId: lifecycle[0]?.executionId,
        stageId,
        sequence: lifecycle[0]?.sequence,
      }));
    }
    const starts = lifecycle.filter((entry) => entry.eventName === OBSERVABILITY_EVENT_NAMES.STAGE_STARTED);
    const ends = lifecycle.filter((entry) =>
      entry.eventName === OBSERVABILITY_EVENT_NAMES.STAGE_COMPLETED ||
      entry.eventName === OBSERVABILITY_EVENT_NAMES.STAGE_SKIPPED ||
      entry.eventName === OBSERVABILITY_EVENT_NAMES.STAGE_FAILED
    );
    if (starts.length > 1 || ends.length > 1) {
      pushWarningByMode(warnings, policy.duplicateStageMode, 'TIMELINE_STAGE_LIFECYCLE_INVALID', createTimelineWarning({
        code: 'TIMELINE_STAGE_DUPLICATE',
        message: 'Timeline contains duplicate stage lifecycle events.',
        executionId: lifecycle[0]?.executionId,
        stageId,
        sequence: lifecycle[1]?.sequence,
      }));
    }
    const start = starts[0];
    const end = ends[0];
    if (start === undefined && end?.eventName !== OBSERVABILITY_EVENT_NAMES.STAGE_SKIPPED) {
      pushWarningByMode(warnings, policy.missingStartMode, 'TIMELINE_STAGE_LIFECYCLE_INVALID', createTimelineWarning({
        code: 'TIMELINE_STAGE_START_MISSING',
        message: 'Stage lifecycle end exists without a stage start.',
        executionId: end?.executionId ?? lifecycle[0]?.executionId,
        eventId: end?.eventId,
        stageId,
        sequence: end?.sequence,
      }));
    }
    if (start !== undefined && end === undefined) {
      pushWarningByMode(warnings, policy.missingEndMode, 'TIMELINE_STAGE_LIFECYCLE_INVALID', createTimelineWarning({
        code: 'TIMELINE_STAGE_END_MISSING',
        message: 'Stage lifecycle start exists without a terminal stage event.',
        executionId: start.executionId,
        eventId: start.eventId,
        stageId,
        sequence: start.sequence,
      }));
    }
    if (start !== undefined && end !== undefined && end.sequence < start.sequence) {
      pushWarningByMode(warnings, policy.duplicateStageMode, 'TIMELINE_STAGE_LIFECYCLE_INVALID', createTimelineWarning({
        code: 'TIMELINE_STAGE_ORDER_INVALID',
        message: 'Stage lifecycle end appears before stage start.',
        executionId: start.executionId,
        eventId: end.eventId,
        stageId,
        sequence: end.sequence,
      }));
    }
    const status = end === undefined ? 'incomplete' : stageStatusFromLifecycle(end.lifecycleType, stringValue(end, 'status'));
    const durationMs = durationBetween(start?.timestamp, end?.timestamp, warnings, policy, {
      executionId: start?.executionId ?? end?.executionId,
      eventId: end?.eventId,
      stageId,
      sequence: end?.sequence,
    });
    const metadata: TimelineSafeMetadata = Object.freeze({
      ...(numberValue(end, 'durationMs') === undefined ? {} : { reportedDurationMs: numberValue(end, 'durationMs') }),
      ...(numberValue(end, 'warningCount') === undefined ? {} : { reportedWarningCount: numberValue(end, 'warningCount') }),
    });
    spans.push(Object.freeze({
      stageId,
      stageName: stageId,
      status,
      ...(start === undefined ? {} : { startEventId: start.eventId, startedAt: start.timestamp, startSequence: start.sequence }),
      ...(end === undefined ? {} : { endEventId: end.eventId, completedAt: end.timestamp, endSequence: end.sequence }),
      ...(durationMs === undefined ? {} : { durationMs }),
      ...(stringValue(end, 'reason') === undefined ? {} : { skipReason: stringValue(end, 'reason') }),
      ...(stringValue(end, 'code') === undefined ? {} : { failureCode: stringValue(end, 'code') }),
      warningCount: numberValue(end, 'warningCount') ?? lifecycle.filter((entry) => entry.severity === 'warning').length,
      metadata,
    }));
  }
  const sorted = spans.sort((left, right) => {
    const leftOrder = CANONICAL_STAGE_ORDER.indexOf(left.stageId as typeof CANONICAL_STAGE_ORDER[number]);
    const rightOrder = CANONICAL_STAGE_ORDER.indexOf(right.stageId as typeof CANONICAL_STAGE_ORDER[number]);
    const normalizedLeft = leftOrder === -1 ? Number.MAX_SAFE_INTEGER : leftOrder;
    const normalizedRight = rightOrder === -1 ? Number.MAX_SAFE_INTEGER : rightOrder;
    if (normalizedLeft !== normalizedRight) return normalizedLeft - normalizedRight;
    return (left.startSequence ?? left.endSequence ?? 0) - (right.startSequence ?? right.endSequence ?? 0);
  });
  for (let index = 1; index < sorted.length; index += 1) {
    const previous = sorted[index - 1];
    const current = sorted[index];
    if (previous === undefined || current === undefined) continue;
    const previousOrder = CANONICAL_STAGE_ORDER.indexOf(previous.stageId as typeof CANONICAL_STAGE_ORDER[number]);
    const currentOrder = CANONICAL_STAGE_ORDER.indexOf(current.stageId as typeof CANONICAL_STAGE_ORDER[number]);
    if (previousOrder > currentOrder && currentOrder !== -1) {
      pushWarningByMode(warnings, policy.duplicateStageMode, 'TIMELINE_STAGE_LIFECYCLE_INVALID', createTimelineWarning({
        code: 'TIMELINE_STAGE_ORDER_INVALID',
        message: 'Stage order violates canonical AI pipeline order.',
        executionId: entries[0]?.executionId,
        stageId: current.stageId,
        sequence: current.startSequence ?? current.endSequence,
      }));
    }
  }
  return Object.freeze(sorted);
};
