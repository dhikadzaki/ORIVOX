import type { ObservabilityEventName } from './event-names.js';

export type ObservabilityEventCategory =
  | 'execution'
  | 'stage'
  | 'provider'
  | 'parser'
  | 'safety'
  | 'enrichment'
  | 'confidence'
  | 'fallback'
  | 'system';

export type ObservabilityEventVersion = string;
export type ObservabilityEventId = string;
export type ExecutionId = string;
export type EventSequence = number;
export type EventTimestamp = string;
export type EventSeverity = 'debug' | 'info' | 'warning' | 'error' | 'critical';
export type EventSource = string;

export type EventPrimitive = string | number | boolean | null;
export type EventPayloadValue = EventPrimitive | undefined | readonly EventPayloadValue[] | { readonly [key: string]: EventPayloadValue };
export type EventPayload = Readonly<Record<string, EventPayloadValue>>;
export type EventMetadata = Readonly<Record<string, EventPayloadValue>>;

export interface ObservabilityEvent<TPayload extends EventPayload = EventPayload> {
  readonly id: ObservabilityEventId;
  readonly name: ObservabilityEventName;
  readonly version: ObservabilityEventVersion;
  readonly category: ObservabilityEventCategory;
  readonly executionId: ExecutionId;
  readonly sequence: EventSequence;
  readonly timestamp: EventTimestamp;
  readonly source: EventSource;
  readonly severity: EventSeverity;
  readonly payload: Readonly<TPayload>;
  readonly metadata: EventMetadata;
}

export interface ExecutionStartedPayload extends EventPayload {
  readonly mode: string;
}

export interface ExecutionCompletedPayload extends EventPayload {
  readonly status: string;
  readonly durationMs: number;
  readonly warningCount: number;
  readonly issueCount: number;
}

export interface ExecutionFailedPayload extends EventPayload {
  readonly status: string;
  readonly code?: string;
  readonly stage?: string;
  readonly retryable?: boolean;
}

export interface FallbackActivatedPayload extends EventPayload {
  readonly reason: string;
  readonly stage?: string;
}

export interface StageStartedPayload extends EventPayload {
  readonly stage: string;
}

export interface StageCompletedPayload extends EventPayload {
  readonly stage: string;
  readonly status: string;
  readonly durationMs: number;
  readonly warningCount: number;
}

export interface StageSkippedPayload extends EventPayload {
  readonly stage: string;
  readonly reason: string;
  readonly fallbackActivated: boolean;
}

export interface StageFailedPayload extends EventPayload {
  readonly stage: string;
  readonly code: string;
  readonly durationMs: number;
  readonly retryable: boolean;
  readonly fallbackAvailable: boolean;
}

export interface ProviderResolvedPayload extends EventPayload {
  readonly providerId: string;
  readonly capabilityCount?: number;
  readonly noop?: boolean;
}

export interface ProviderCompletedPayload extends EventPayload {
  readonly providerId: string;
  readonly modelId?: string;
  readonly durationMs?: number;
  readonly inputTokens?: number;
  readonly outputTokens?: number;
  readonly totalTokens?: number;
  readonly finishReason?: string;
  readonly retryCount: number;
  readonly success: boolean;
}

export interface ProviderFailedPayload extends EventPayload {
  readonly providerId: string;
  readonly code: string;
  readonly retryable: boolean;
  readonly timeout: boolean;
}

export interface ParserCompletedPayload extends EventPayload {
  readonly success: boolean;
  readonly outputSizeBytes: number;
  readonly warningCount: number;
  readonly recoveredIssueCount: number;
}

export interface ParserFailedPayload extends EventPayload {
  readonly code: string;
  readonly errorCount: number;
}

export interface SafetyCompletedPayload extends EventPayload {
  readonly stage: 'preflight' | 'postflight';
  readonly disposition: string;
  readonly passed: boolean;
  readonly score: number;
  readonly threatCount: number;
  readonly groundingStatus?: string;
}

export interface SafetyRejectedPayload extends EventPayload {
  readonly stage: 'preflight' | 'postflight';
  readonly disposition: string;
  readonly threatCount?: number;
  readonly groundingStatus?: string;
}

export interface EnrichmentCompletedPayload extends EventPayload {
  readonly mode: string;
  readonly activeSuggestions: number;
  readonly rejectedSuggestions: number;
}

export interface ConfidenceCompletedPayload extends EventPayload {
  readonly overallScore: number;
  readonly overallLabel: string;
  readonly scoredSuggestions: number;
}

export interface SubscriberFailedPayload extends EventPayload {
  readonly subscriberId: string;
  readonly eventName: string;
  readonly message: string;
}

export interface EventSubscriberFailure {
  readonly subscriberId: string;
  readonly message: string;
  readonly eventName: ObservabilityEventName;
}

export interface EventPublishResult {
  readonly eventId?: ObservabilityEventId;
  readonly deliveredCount: number;
  readonly failedSubscriberCount: number;
  readonly skippedSubscriberCount: number;
  readonly warnings: readonly string[];
  readonly subscriberFailures: readonly EventSubscriberFailure[];
  readonly dropped: boolean;
  readonly validation: { readonly valid: boolean; readonly errors: readonly string[] };
}

export interface EventCollection {
  readonly executionId: ExecutionId;
  readonly events: readonly ObservabilityEvent[];
  readonly droppedCount: number;
}

export type SubscriberFailureMode = 'isolate' | 'collect-and-continue' | 'fail-publish';
export type UnknownEventMode = 'reject' | 'drop';
export type DuplicateSubscriberBehavior = 'reject' | 'ignore' | 'replace';
export type CollectorRetentionMode = 'drop-oldest' | 'reject-new' | 'no-retention';

export interface EventPolicy {
  readonly enabled: boolean;
  readonly eventVersion: ObservabilityEventVersion;
  readonly maximumPayloadBytes: number;
  readonly maximumMetadataKeys: number;
  readonly maximumObjectDepth: number;
  readonly maximumArrayLength: number;
  readonly subscriberFailureMode: SubscriberFailureMode;
  readonly unknownEventMode: UnknownEventMode;
  readonly duplicateSubscriberBehavior: DuplicateSubscriberBehavior;
  readonly validationStrict: boolean;
  readonly collector: {
    readonly maxEventsPerExecution: number;
    readonly maxExecutionCollections: number;
    readonly retentionMode: CollectorRetentionMode;
  };
}

export interface EventFilter {
  readonly names?: readonly ObservabilityEventName[];
  readonly categories?: readonly ObservabilityEventCategory[];
  readonly executionIds?: readonly ExecutionId[];
  readonly severities?: readonly EventSeverity[];
  readonly sources?: readonly EventSource[];
}

export type EventHandler = (event: ObservabilityEvent) => void | Promise<void>;

export interface EventSubscriber {
  readonly id: string;
  readonly filter?: EventFilter;
  readonly handle: EventHandler;
}

export interface EventSubscription {
  readonly id: string;
  unsubscribe(): void;
}

export interface PublishEventOptions {
  readonly severity?: EventSeverity;
  readonly source?: EventSource;
  readonly metadata?: EventMetadata;
}

export interface ExecutionEventScope {
  readonly executionId: ExecutionId;
  publish(
    name: ObservabilityEventName,
    payload?: EventPayload,
    options?: PublishEventOptions
  ): Promise<EventPublishResult>;
  close(): void;
}

export interface EventBus {
  publish(event: ObservabilityEvent): Promise<EventPublishResult>;
  subscribe(subscriber: EventSubscriber): EventSubscription;
  createExecutionScope(executionId: ExecutionId, options?: { readonly source?: EventSource; readonly metadata?: EventMetadata }): ExecutionEventScope;
  clear?(): void;
}
