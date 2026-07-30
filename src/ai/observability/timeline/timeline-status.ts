import { OBSERVABILITY_EVENT_NAMES, type ObservabilityEventName } from '../events/index.js';
import type { ExecutionTimelineStatus, StageTimelineStatus, TimelineLifecycleType } from './timeline.types.js';

export const TIMELINE_SCHEMA_VERSION = '1.0';

export const TERMINAL_EXECUTION_EVENT_NAMES = Object.freeze([
  OBSERVABILITY_EVENT_NAMES.EXECUTION_COMPLETED,
  OBSERVABILITY_EVENT_NAMES.EXECUTION_COMPLETED_WITH_WARNINGS,
  OBSERVABILITY_EVENT_NAMES.EXECUTION_FAILED,
  OBSERVABILITY_EVENT_NAMES.EXECUTION_CANCELLED,
  OBSERVABILITY_EVENT_NAMES.EXECUTION_TIMED_OUT,
] as const satisfies readonly ObservabilityEventName[]);

export const CANONICAL_STAGE_ORDER = Object.freeze([
  'validate-input',
  'build-context',
  'build-prompt',
  'preflight-safety',
  'resolve-provider',
  'execute-provider',
  'parse-response',
  'postflight-safety',
  'enrich-result',
  'calculate-confidence',
  'finalize-result',
] as const);

export const isTerminalExecutionEventName = (name: ObservabilityEventName): boolean =>
  (TERMINAL_EXECUTION_EVENT_NAMES as readonly string[]).includes(name);

export const lifecycleTypeForEventName = (name: ObservabilityEventName): TimelineLifecycleType => {
  if (name.endsWith('.started')) return 'started';
  if (name.endsWith('.completed')) return 'completed';
  if (name.endsWith('completed_with_warnings')) return 'completed-with-warnings';
  if (name.endsWith('.failed')) return 'failed';
  if (name.endsWith('.cancelled')) return 'cancelled';
  if (name.endsWith('.timed_out') || name.endsWith('.timeout')) return 'timed-out';
  if (name.endsWith('.skipped')) return 'skipped';
  if (name.endsWith('.recovered')) return 'recovered';
  if (name.endsWith('.rejected')) return 'rejected';
  if (name.endsWith('.retry')) return 'retry';
  if (name.endsWith('.resolved')) return 'resolved';
  if (name.endsWith('fallback_activated')) return 'fallback-activated';
  return 'unknown';
};

export const executionStatusForTerminal = (
  name: ObservabilityEventName,
  payloadStatus: string | undefined,
  fallbackActivated: boolean
): ExecutionTimelineStatus => {
  if (name === OBSERVABILITY_EVENT_NAMES.EXECUTION_COMPLETED) return 'completed';
  if (name === OBSERVABILITY_EVENT_NAMES.EXECUTION_COMPLETED_WITH_WARNINGS) {
    return fallbackActivated || payloadStatus === 'deterministic-fallback' ? 'fallback-completed' : 'completed-with-warnings';
  }
  if (name === OBSERVABILITY_EVENT_NAMES.EXECUTION_FAILED) return 'failed';
  if (name === OBSERVABILITY_EVENT_NAMES.EXECUTION_CANCELLED) return 'cancelled';
  if (name === OBSERVABILITY_EVENT_NAMES.EXECUTION_TIMED_OUT) return 'timed-out';
  return 'invalid';
};

export const stageStatusFromLifecycle = (lifecycleType: TimelineLifecycleType, payloadStatus?: string): StageTimelineStatus => {
  if (lifecycleType === 'completed') return payloadStatus === 'completed-with-warnings' ? 'completed-with-warnings' : 'completed';
  if (lifecycleType === 'skipped') return 'skipped';
  if (lifecycleType === 'failed' || lifecycleType === 'rejected') return 'failed';
  if (lifecycleType === 'cancelled') return 'cancelled';
  if (lifecycleType === 'timed-out') return 'timed-out';
  if (lifecycleType === 'started') return 'running';
  return 'incomplete';
};
