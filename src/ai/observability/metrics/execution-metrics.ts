import type { TimelineSnapshot } from '../timeline/index.js';
import type { ExecutionMetrics } from './metrics.types.js';

const stringValue = (value: unknown): string | undefined => typeof value === 'string' ? value : undefined;

export const buildExecutionMetrics = (timeline: TimelineSnapshot): ExecutionMetrics => {
  const completedStages = timeline.stages.filter((stage) => stage.status === 'completed').length;
  const completedWithWarningsStages = timeline.stages.filter((stage) => stage.status === 'completed-with-warnings').length;
  const failedStages = timeline.stages.filter((stage) => stage.status === 'failed').length;
  const skippedStages = timeline.stages.filter((stage) => stage.status === 'skipped').length;
  const cancelledStages = timeline.stages.filter((stage) => stage.status === 'cancelled').length;
  const timedOutStages = timeline.stages.filter((stage) => stage.status === 'timed-out').length;
  const incompleteStages = timeline.stages.filter((stage) => stage.status === 'incomplete').length;
  const terminal = timeline.executionSpan.endEventId !== undefined;
  return Object.freeze({
    availability: 'available' as const,
    executionId: timeline.executionId,
    executionStatus: timeline.status,
    ...(stringValue(timeline.executionSpan.metadata.mode) === undefined ? {} : { executionMode: stringValue(timeline.executionSpan.metadata.mode) }),
    ...(timeline.executionSpan.startedAt === undefined ? {} : { startedAt: timeline.executionSpan.startedAt }),
    ...(timeline.executionSpan.completedAt === undefined ? {} : { completedAt: timeline.executionSpan.completedAt }),
    ...(timeline.executionSpan.durationMs === undefined ? {} : { durationMs: timeline.executionSpan.durationMs }),
    totalStages: timeline.stages.length,
    completedStages,
    completedWithWarningsStages,
    failedStages,
    skippedStages,
    cancelledStages,
    timedOutStages,
    incompleteStages,
    warningCount: timeline.executionSpan.warningCount + timeline.warnings.length,
    errorCount: timeline.executionSpan.errorCount,
    fallbackActivated: timeline.executionSpan.fallbackActivated,
    cancelled: timeline.status === 'cancelled',
    timedOut: timeline.status === 'timed-out',
    terminal,
    complete: timeline.validation.valid && terminal && timeline.status !== 'incomplete' && timeline.status !== 'invalid',
  });
};
