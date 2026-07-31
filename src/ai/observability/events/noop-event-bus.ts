import { resolveEventPolicy } from './event-policy.js';
import { createExecutionEventScope } from './execution-event-scope.js';
import type { EventBus, EventPolicy, EventPublishResult, EventSubscriber, EventSubscription, ExecutionEventScope, ExecutionId, ObservabilityEvent } from './event.types.js';

const success = (event?: ObservabilityEvent): EventPublishResult => Object.freeze({
  ...(event === undefined ? {} : { eventId: event.id }),
  deliveredCount: 0,
  failedSubscriberCount: 0,
  skippedSubscriberCount: 0,
  warnings: [],
  subscriberFailures: [],
  dropped: false,
  validation: { valid: true, errors: [] },
});

export const createNoopEventBus = (options: {
  readonly policy?: Partial<EventPolicy>;
  readonly clock?: { now(): Date };
  readonly idGenerator?: () => string;
  readonly source?: string;
} = {}): EventBus => {
  const policy = resolveEventPolicy({ ...options.policy, enabled: false });
  return Object.freeze({
    publish: (event: ObservabilityEvent): Promise<EventPublishResult> => Promise.resolve(success(event)),
    subscribe: (subscriber: EventSubscriber): EventSubscription => Object.freeze({
      id: subscriber.id,
      unsubscribe: () => undefined,
    }),
    createExecutionScope: (executionId: ExecutionId): ExecutionEventScope =>
      createExecutionEventScope({
        executionId,
        bus: { publish: (event) => Promise.resolve(success(event)) },
        policy,
        source: options.source ?? 'ai-orchestrator',
        clock: options.clock,
        idGenerator: options.idGenerator,
      }),
    clear: () => undefined,
  });
};
