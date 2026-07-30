import type {
  EventMetadata,
  EventPayload,
  EventPayloadValue,
  EventSequence,
  EventSeverity,
  EventSource,
  ExecutionId,
  ObservabilityEvent,
  ObservabilityEventCategory,
} from '../events/index.js';
import type { ObservabilityEventName } from '../events/index.js';

export type { ExecutionId } from '../events/index.js';

export type TimelineSequence = EventSequence;
export type TimelineTimestamp = string;
export type TimelineDuration = number;
export type TimelineSafeValue = EventPayloadValue;
export type TimelineSafeMetadata = Readonly<Record<string, TimelineSafeValue>>;

export type ExecutionTimelineStatus =
  | 'pending'
  | 'running'
  | 'completed'
  | 'completed-with-warnings'
  | 'failed'
  | 'cancelled'
  | 'timed-out'
  | 'fallback-completed'
  | 'incomplete'
  | 'invalid';

export type StageTimelineStatus =
  | 'pending'
  | 'running'
  | 'completed'
  | 'completed-with-warnings'
  | 'skipped'
  | 'failed'
  | 'cancelled'
  | 'timed-out'
  | 'incomplete';

export type TimelineEntryType =
  | 'execution-lifecycle'
  | 'stage-lifecycle'
  | 'provider-lifecycle'
  | 'parser-lifecycle'
  | 'safety-lifecycle'
  | 'enrichment-lifecycle'
  | 'confidence-lifecycle'
  | 'fallback-lifecycle'
  | 'system'
  | 'generic';

export type TimelineLifecycleType =
  | 'started'
  | 'completed'
  | 'completed-with-warnings'
  | 'failed'
  | 'cancelled'
  | 'timed-out'
  | 'skipped'
  | 'recovered'
  | 'rejected'
  | 'retry'
  | 'resolved'
  | 'fallback-activated'
  | 'unknown';

export interface TimelineEntry {
  readonly eventId: string;
  readonly executionId: ExecutionId;
  readonly sequence: TimelineSequence;
  readonly eventName: ObservabilityEventName;
  readonly category: ObservabilityEventCategory;
  readonly timestamp: TimelineTimestamp;
  readonly source: EventSource;
  readonly severity: EventSeverity;
  readonly type: TimelineEntryType;
  readonly lifecycleType: TimelineLifecycleType;
  readonly stageId?: string;
  readonly summary: TimelineSafeMetadata;
  readonly metadata: TimelineSafeMetadata;
}

export interface ExecutionSpan {
  readonly executionId: ExecutionId;
  readonly status: ExecutionTimelineStatus;
  readonly startEventId?: string;
  readonly endEventId?: string;
  readonly startedAt?: TimelineTimestamp;
  readonly completedAt?: TimelineTimestamp;
  readonly durationMs?: TimelineDuration;
  readonly firstSequence?: TimelineSequence;
  readonly lastSequence?: TimelineSequence;
  readonly terminalEventName?: ObservabilityEventName;
  readonly fallbackActivated: boolean;
  readonly warningCount: number;
  readonly errorCount: number;
  readonly incompleteReason?: string;
  readonly metadata: TimelineSafeMetadata;
}

export interface StageSpan {
  readonly stageId: string;
  readonly stageName: string;
  readonly status: StageTimelineStatus;
  readonly startEventId?: string;
  readonly endEventId?: string;
  readonly startedAt?: TimelineTimestamp;
  readonly completedAt?: TimelineTimestamp;
  readonly durationMs?: TimelineDuration;
  readonly startSequence?: TimelineSequence;
  readonly endSequence?: TimelineSequence;
  readonly skipReason?: string;
  readonly failureCode?: string;
  readonly warningCount: number;
  readonly metadata: TimelineSafeMetadata;
}

export interface StageLifecycle {
  readonly stageId: string;
  readonly starts: readonly TimelineEntry[];
  readonly ends: readonly TimelineEntry[];
  readonly status: StageTimelineStatus;
}

export type TimelineWarningCode =
  | 'TIMELINE_SEQUENCE_GAP'
  | 'TIMELINE_SEQUENCE_DUPLICATE'
  | 'TIMELINE_TIMESTAMP_INVALID'
  | 'TIMELINE_TIMESTAMP_OUT_OF_ORDER'
  | 'TIMELINE_NEGATIVE_DURATION'
  | 'TIMELINE_EXECUTION_START_MISSING'
  | 'TIMELINE_TERMINAL_EVENT_MISSING'
  | 'TIMELINE_TERMINAL_EVENT_DUPLICATE'
  | 'TIMELINE_EVENT_AFTER_TERMINAL'
  | 'TIMELINE_STAGE_START_MISSING'
  | 'TIMELINE_STAGE_END_MISSING'
  | 'TIMELINE_STAGE_DUPLICATE'
  | 'TIMELINE_STAGE_ORDER_INVALID'
  | 'TIMELINE_UNKNOWN_EVENT'
  | 'TIMELINE_UNKNOWN_STAGE'
  | 'TIMELINE_INCOMPLETE'
  | 'TIMELINE_ENTRY_LIMIT_REACHED';

export interface TimelineWarning {
  readonly code: TimelineWarningCode;
  readonly message: string;
  readonly executionId?: ExecutionId;
  readonly eventId?: string;
  readonly stageId?: string;
  readonly sequence?: TimelineSequence;
  readonly metadata?: TimelineSafeMetadata;
}

export interface TimelineValidationResult {
  readonly valid: boolean;
  readonly warnings: readonly TimelineWarning[];
}

export interface TimelineFallback {
  readonly activated: boolean;
  readonly eventId?: string;
  readonly sequence?: TimelineSequence;
  readonly timestamp?: TimelineTimestamp;
  readonly reason?: string;
  readonly failedStage?: string;
  readonly retryable?: boolean;
  readonly degradedMode?: string;
  readonly summary: TimelineSafeMetadata;
}

export interface TimelineSnapshot {
  readonly executionId: ExecutionId;
  readonly status: ExecutionTimelineStatus;
  readonly executionSpan: ExecutionSpan;
  readonly entries: readonly TimelineEntry[];
  readonly stages: readonly StageSpan[];
  readonly fallback?: TimelineFallback;
  readonly warnings: readonly TimelineWarning[];
  readonly validation: TimelineValidationResult;
  readonly createdAt: TimelineTimestamp;
  readonly schemaVersion: string;
  readonly eventCount: number;
  readonly stageCount: number;
}

export type ExecutionTimeline = TimelineSnapshot;

export type TimelinePolicyMode = 'reject' | 'warn' | 'ignore';

export interface TimelinePolicy {
  readonly strictSequenceValidation: boolean;
  readonly allowUnknownEvents: boolean;
  readonly allowIncompleteTimeline: boolean;
  readonly duplicateEventMode: TimelinePolicyMode;
  readonly duplicateStageMode: TimelinePolicyMode;
  readonly missingStartMode: TimelinePolicyMode;
  readonly missingEndMode: TimelinePolicyMode;
  readonly timestampValidationMode: TimelinePolicyMode;
  readonly negativeDurationMode: TimelinePolicyMode;
  readonly maximumEntries: number;
  readonly maximumStages: number;
  readonly includeSystemEvents: boolean;
  readonly includeComponentEvents: boolean;
  readonly freezeOutput: boolean;
}

export interface TimelineBuildResult {
  readonly timeline: TimelineSnapshot;
  readonly validation: TimelineValidationResult;
  readonly warnings: readonly TimelineWarning[];
}

export interface TimelineBuildOptions {
  readonly executionId?: ExecutionId;
  readonly policy?: Partial<TimelinePolicy>;
  readonly createdAt?: TimelineTimestamp;
}

export interface TimelineService {
  build(events: readonly ObservabilityEvent[], options?: TimelineBuildOptions): TimelineBuildResult;
  buildForExecution(executionId: ExecutionId, events: readonly ObservabilityEvent[], options?: Omit<TimelineBuildOptions, 'executionId'>): TimelineBuildResult;
  buildFromCollection(collection: { readonly executionId: ExecutionId; readonly events: readonly ObservabilityEvent[] }, options?: Omit<TimelineBuildOptions, 'executionId'>): TimelineBuildResult;
}

export interface TimelineBuilder {
  build(events: readonly ObservabilityEvent[], options?: TimelineBuildOptions): TimelineBuildResult;
}

export type TimelineEntrySource = Pick<ObservabilityEvent, 'id' | 'executionId' | 'sequence' | 'name' | 'category' | 'timestamp' | 'source' | 'severity' | 'payload' | 'metadata'>;

export const timelineValue = (value: EventPayload | EventMetadata): TimelineSafeMetadata => value;
