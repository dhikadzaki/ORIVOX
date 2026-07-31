import { createEventFactory } from './event-factory.js';
import type { EventBus, EventMetadata, EventPayload, EventPolicy, EventPublishResult, EventSource, ExecutionEventScope, ExecutionId } from './event.types.js';
import type { ObservabilityEventName } from './event-names.js';
import { EventSystemError } from './event-errors.js';

export const createExecutionEventScope = (details: {
  readonly executionId: ExecutionId;
  readonly bus: Pick<EventBus, 'publish'>;
  readonly policy: EventPolicy;
  readonly source: EventSource;
  readonly metadata?: EventMetadata;
  readonly clock?: { now(): Date };
  readonly idGenerator?: () => string;
}): ExecutionEventScope => {
  let sequence = 0;
  let closed = false;
  const factory = createEventFactory({
    executionId: details.executionId,
    policy: details.policy,
    source: details.source,
    metadata: details.metadata,
    clock: details.clock,
    idGenerator: details.idGenerator,
    nextSequence: () => sequence++,
  });

  return Object.freeze({
    executionId: details.executionId,
    publish: async (name: ObservabilityEventName, payload: EventPayload = {}, options = {}): Promise<EventPublishResult> => {
      if (closed) {
        throw new EventSystemError({
          code: 'EVENT_SCOPE_CLOSED',
          message: 'Execution event scope is closed.',
          eventName: name,
          executionId: details.executionId,
        });
      }
      if (!details.policy.enabled) {
        return Object.freeze({
          deliveredCount: 0,
          failedSubscriberCount: 0,
          skippedSubscriberCount: 0,
          warnings: [],
          subscriberFailures: [],
          dropped: false,
          validation: { valid: true, errors: [] },
        });
      }
      return details.bus.publish(factory.create(name, payload, options));
    },
    close: () => {
      closed = true;
    },
  });
};
