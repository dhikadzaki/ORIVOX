import { EventSystemError } from './event-errors.js';
import { resolveEventPolicy } from './event-policy.js';
import type { EventCollection, EventPolicy, EventSubscriber, ExecutionId, ObservabilityEvent } from './event.types.js';
import type { ObservabilityEventName } from './event-names.js';

interface CollectionState {
  events: ObservabilityEvent[];
  sequences: Set<number>;
  droppedCount: number;
}

export class EventCollector {
  readonly subscriber: EventSubscriber;
  private readonly policy: EventPolicy;
  private readonly collections = new Map<ExecutionId, CollectionState>();

  constructor(options: { readonly id?: string; readonly policy?: Partial<EventPolicy> } = {}) {
    this.policy = resolveEventPolicy(options.policy);
    this.subscriber = Object.freeze({
      id: options.id ?? 'event-collector',
      handle: (event: ObservabilityEvent) => {
        this.collect(event);
      },
    });
  }

  collect(event: ObservabilityEvent): void {
    if (this.policy.collector.retentionMode === 'no-retention') return;
    let state = this.collections.get(event.executionId);
    if (state === undefined) {
      this.ensureExecutionCapacity();
      state = { events: [], sequences: new Set(), droppedCount: 0 };
      this.collections.set(event.executionId, state);
    }
    const last = state.events[state.events.length - 1];
    if (state.sequences.has(event.sequence)) {
      throw new EventSystemError({
        code: 'EVENT_SEQUENCE_DUPLICATE',
        message: 'Duplicate event sequence for execution.',
        eventName: event.name,
        executionId: event.executionId,
        metadata: { sequence: event.sequence },
      });
    }
    if (last !== undefined && event.sequence < last.sequence) {
      throw new EventSystemError({
        code: 'EVENT_SEQUENCE_INVALID',
        message: 'Event sequence arrived out of order.',
        eventName: event.name,
        executionId: event.executionId,
        metadata: { sequence: event.sequence, previousSequence: last.sequence },
      });
    }
    if (state.events.length >= this.policy.collector.maxEventsPerExecution) {
      if (this.policy.collector.retentionMode === 'reject-new') {
        throw new EventSystemError({
          code: 'EVENT_COLLECTION_LIMIT_REACHED',
          message: 'Event collection limit reached.',
          eventName: event.name,
          executionId: event.executionId,
        });
      }
      const removed = state.events.shift();
      if (removed !== undefined) state.sequences.delete(removed.sequence);
      state.droppedCount += 1;
    }
    state.events.push(event);
    state.sequences.add(event.sequence);
  }

  getExecution(executionId: ExecutionId): EventCollection {
    const state = this.collections.get(executionId);
    return Object.freeze({
      executionId,
      events: Object.freeze([...(state?.events ?? [])]),
      droppedCount: state?.droppedCount ?? 0,
    });
  }

  getByName(executionId: ExecutionId, name: ObservabilityEventName): readonly ObservabilityEvent[] {
    return Object.freeze(this.getExecution(executionId).events.filter((event) => event.name === name));
  }

  getAll(): readonly EventCollection[] {
    return Object.freeze([...this.collections.keys()].map((executionId) => this.getExecution(executionId)));
  }

  clearExecution(executionId: ExecutionId): boolean {
    return this.collections.delete(executionId);
  }

  clear(): void {
    this.collections.clear();
  }

  private ensureExecutionCapacity(): void {
    if (this.collections.size < this.policy.collector.maxExecutionCollections) return;
    if (this.policy.collector.retentionMode === 'reject-new') {
      throw new EventSystemError({
        code: 'EVENT_COLLECTION_LIMIT_REACHED',
        message: 'Event execution collection limit reached.',
      });
    }
    const firstKey = this.collections.keys().next().value as ExecutionId | undefined;
    if (firstKey !== undefined) this.collections.delete(firstKey);
  }
}

export const createEventCollector = (options?: ConstructorParameters<typeof EventCollector>[0]): EventCollector =>
  new EventCollector(options);
