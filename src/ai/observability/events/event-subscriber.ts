import type { EventFilter, EventSubscriber, ObservabilityEvent } from './event.types.js';

const includes = <T>(values: readonly T[] | undefined, value: T): boolean =>
  values === undefined || values.includes(value);

export const eventMatchesFilter = (event: ObservabilityEvent, filter: EventFilter | undefined): boolean => {
  if (filter === undefined) return true;
  return includes(filter.names, event.name) &&
    includes(filter.categories, event.category) &&
    includes(filter.executionIds, event.executionId) &&
    includes(filter.severities, event.severity) &&
    includes(filter.sources, event.source);
};

export const createEventSubscriber = (subscriber: EventSubscriber): EventSubscriber =>
  Object.freeze({
    id: subscriber.id,
    ...(subscriber.filter === undefined ? {} : { filter: Object.freeze({ ...subscriber.filter }) }),
    handle: subscriber.handle,
  });
