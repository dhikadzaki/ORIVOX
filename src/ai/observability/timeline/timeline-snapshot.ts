import { deepFreeze } from '../../../core/deep-freeze.js';
import { TIMELINE_SCHEMA_VERSION } from './timeline-status.js';
import type { ExecutionSpan, StageSpan, TimelineFallback, TimelineSnapshot, TimelineValidationResult, TimelineEntry, TimelineWarning } from './timeline.types.js';

export const createTimelineSnapshot = (details: {
  readonly executionId: string;
  readonly executionSpan: ExecutionSpan;
  readonly entries: readonly TimelineEntry[];
  readonly stages: readonly StageSpan[];
  readonly fallback?: TimelineFallback;
  readonly warnings: readonly TimelineWarning[];
  readonly createdAt: string;
  readonly freezeOutput: boolean;
}): TimelineSnapshot => {
  const validation: TimelineValidationResult = Object.freeze({
    valid: details.executionSpan.status !== 'invalid',
    warnings: Object.freeze([...details.warnings]),
  });
  const snapshot: TimelineSnapshot = {
    executionId: details.executionId,
    status: details.executionSpan.status,
    executionSpan: details.executionSpan,
    entries: Object.freeze([...details.entries]),
    stages: Object.freeze([...details.stages]),
    ...(details.fallback === undefined ? {} : { fallback: details.fallback }),
    warnings: Object.freeze([...details.warnings]),
    validation,
    createdAt: details.createdAt,
    schemaVersion: TIMELINE_SCHEMA_VERSION,
    eventCount: details.entries.length,
    stageCount: details.stages.length,
  };
  return details.freezeOutput ? deepFreeze(snapshot) as TimelineSnapshot : Object.freeze(snapshot);
};
