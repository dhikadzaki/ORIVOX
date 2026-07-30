import type { TimelineEntry, TimelineSnapshot } from '../timeline/index.js';
import { CANONICAL_STAGE_ORDER } from '../timeline/index.js';
import type { StageMetrics } from './metrics.types.js';

export const buildStageMetrics = (timeline: TimelineSnapshot): readonly StageMetrics[] => Object.freeze(
  timeline.stages.map((stage) => {
    const stageEntries = timeline.entries.filter((entry) => entry.stageId === stage.stageId);
    const retryCount = stageEntries.filter((entry) => entry.lifecycleType === 'retry' || entry.lifecycleType === 'recovered').length;
    const failures = stageEntries.filter((entry) => entry.lifecycleType === 'failed' || entry.lifecycleType === 'rejected').length;
    const canonicalOrder = CANONICAL_STAGE_ORDER.indexOf(stage.stageId as typeof CANONICAL_STAGE_ORDER[number]);
    return Object.freeze({
      stageId: stage.stageId,
      stageName: stage.stageName,
      occurrence: 1,
      ...(canonicalOrder === -1 ? {} : { canonicalOrder: canonicalOrder + 1 }),
      status: stage.status,
      availability: 'available' as const,
      ...(stage.durationMs === undefined ? {} : { durationMs: stage.durationMs }),
      ...(stage.startedAt === undefined ? {} : { startedAt: stage.startedAt }),
      ...(stage.completedAt === undefined ? {} : { completedAt: stage.completedAt }),
      retryCount,
      warningCount: stage.warningCount,
      failureCount: failures + (stage.failureCode === undefined ? 0 : 1),
      skipped: stage.status === 'skipped',
      ...(stage.skipReason === undefined ? {} : { skipReason: stage.skipReason }),
      ...(stage.failureCode === undefined ? {} : { failureCode: stage.failureCode }),
      incomplete: stage.status === 'incomplete',
      metadata: stage.metadata,
    } satisfies StageMetrics);
  })
);

export const entriesForStage = (timeline: TimelineSnapshot, stageId: string): readonly TimelineEntry[] =>
  Object.freeze(timeline.entries.filter((entry) => entry.stageId === stageId));
