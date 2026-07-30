import { EventSystemError, safeErrorMessage } from './event-errors.js';
import { resolveEventPolicy } from './event-policy.js';
import { createEventSubscriber, eventMatchesFilter } from './event-subscriber.js';
import { createExecutionEventScope } from './execution-event-scope.js';
import { validateObservabilityEvent } from './event-validator.js';
import type { EventBus, EventMetadata, EventPolicy, EventPublishResult, EventSubscriber, EventSubscriberFailure, EventSubscription, ExecutionEventScope, ExecutionId, ObservabilityEvent } from './event.types.js';

export const createInMemoryEventBus = (options: {
  readonly policy?: Partial<EventPolicy>;
  readonly clock?: { now(): Date };
  readonly idGenerator?: () => string;
  readonly source?: string;
  readonly metadata?: EventMetadata;
} = {}): EventBus => {
  const policy = resolveEventPolicy(options.policy);
  const subscribers = new Map<string, EventSubscriber>();

  const subscription = (id: string): EventSubscription => Object.freeze({
    id,
    unsubscribe: () => {
      subscribers.delete(id);
    },
  });

  const bus: EventBus = {
    publish: async (event: ObservabilityEvent): Promise<EventPublishResult> => {
      if (!policy.enabled) return publishResult(event.id, 0, 0, 0, [], [], false, []);
      const errors = validateObservabilityEvent(event, policy);
      if (errors.length > 0) {
        if (policy.unknownEventMode === 'drop') return publishResult(event.id, 0, 0, subscribers.size, errors, [], true, errors);
        throw new EventSystemError({
          code: 'EVENT_VALIDATION_FAILED',
          message: errors.join('; '),
          eventName: event.name,
          executionId: event.executionId,
        });
      }
      let delivered = 0;
      let skipped = 0;
      const failures: EventSubscriberFailure[] = [];
      const snapshot = [...subscribers.values()];
      for (const subscriber of snapshot) {
        if (!subscribers.has(subscriber.id)) {
          skipped += 1;
          continue;
        }
        if (!eventMatchesFilter(event, subscriber.filter)) {
          skipped += 1;
          continue;
        }
        try {
          await subscriber.handle(event);
          delivered += 1;
        } catch (error) {
          const failure = Object.freeze({ subscriberId: subscriber.id, eventName: event.name, message: safeErrorMessage(error) });
          failures.push(failure);
          if (policy.subscriberFailureMode === 'fail-publish') {
            throw new EventSystemError({
              code: 'EVENT_SUBSCRIBER_FAILED',
              message: failure.message,
              eventName: event.name,
              executionId: event.executionId,
              subscriberId: subscriber.id,
              cause: error instanceof Error ? error : undefined,
            });
          }
        }
      }
      return publishResult(event.id, delivered, failures.length, skipped, failures.length === 0 ? [] : ['One or more event subscribers failed.'], failures, false, []);
    },
    subscribe: (subscriber: EventSubscriber): EventSubscription => {
      const existing = subscribers.has(subscriber.id);
      if (existing && policy.duplicateSubscriberBehavior === 'reject') {
        throw new EventSystemError({
          code: 'EVENT_SUBSCRIBER_DUPLICATE',
          message: `Event subscriber '${subscriber.id}' is already registered.`,
          subscriberId: subscriber.id,
        });
      }
      if (existing && policy.duplicateSubscriberBehavior === 'ignore') return subscription(subscriber.id);
      subscribers.set(subscriber.id, createEventSubscriber(subscriber));
      return subscription(subscriber.id);
    },
    createExecutionScope: (executionId: ExecutionId, scopeOptions = {}): ExecutionEventScope =>
      createExecutionEventScope({
        executionId,
        bus,
        policy,
        source: scopeOptions.source ?? options.source ?? 'ai-orchestrator',
        metadata: scopeOptions.metadata ?? options.metadata,
        clock: options.clock,
        idGenerator: options.idGenerator,
      }),
    clear: () => {
      subscribers.clear();
    },
  };
  return bus;
};

const publishResult = (
  eventId: string | undefined,
  deliveredCount: number,
  failedSubscriberCount: number,
  skippedSubscriberCount: number,
  warnings: readonly string[],
  subscriberFailures: readonly EventSubscriberFailure[],
  dropped: boolean,
  validationErrors: readonly string[]
): EventPublishResult => Object.freeze({
  ...(eventId === undefined ? {} : { eventId }),
  deliveredCount,
  failedSubscriberCount,
  skippedSubscriberCount,
  warnings: Object.freeze([...warnings]),
  subscriberFailures: Object.freeze([...subscriberFailures]),
  dropped,
  validation: Object.freeze({ valid: validationErrors.length === 0, errors: Object.freeze([...validationErrors]) }),
});
