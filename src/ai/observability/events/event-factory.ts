import { OBSERVABILITY_EVENT_VERSION, type ObservabilityEventName } from './event-names.js';
import { sanitizeEventMetadata, sanitizeEventPayload } from './event-sanitizer.js';
import { assertValidObservabilityEvent } from './event-validator.js';
import type { EventMetadata, EventPayload, EventPolicy, EventSeverity, EventSource, ExecutionId, ObservabilityEvent, ObservabilityEventCategory } from './event.types.js';

const categoryForName = (name: ObservabilityEventName): ObservabilityEventCategory => {
  if (name.includes('.execution.')) return name.endsWith('fallback_activated') ? 'fallback' : 'execution';
  if (name.includes('.stage.')) return 'stage';
  if (name.includes('.provider.')) return 'provider';
  if (name.includes('.parser.')) return 'parser';
  if (name.includes('.safety.')) return 'safety';
  if (name.includes('.enrichment.')) return 'enrichment';
  if (name.includes('.confidence.')) return 'confidence';
  return 'system';
};

const severityForName = (name: ObservabilityEventName): EventSeverity => {
  if (name.endsWith('.failed') || name.endsWith('.rejected') || name.endsWith('.timed_out')) return 'error';
  if (name.endsWith('completed_with_warnings') || name.endsWith('fallback_activated') || name.endsWith('event_dropped') || name.endsWith('subscriber_failed')) return 'warning';
  if (name.endsWith('.cancelled')) return 'warning';
  return 'info';
};

export interface EventFactory {
  create(
    name: ObservabilityEventName,
    payload?: EventPayload,
    options?: { readonly severity?: EventSeverity; readonly source?: EventSource; readonly metadata?: EventMetadata }
  ): ObservabilityEvent;
}

export const createEventFactory = (details: {
  readonly executionId: ExecutionId;
  readonly policy: EventPolicy;
  readonly source: EventSource;
  readonly metadata?: EventMetadata;
  readonly nextSequence: () => number;
  readonly clock?: { now(): Date };
  readonly idGenerator?: () => string;
}): EventFactory => ({
  create: (name, payload = {}, options = {}) => {
    const sequence = details.nextSequence();
    const event: ObservabilityEvent = Object.freeze({
      id: details.idGenerator?.() ?? `evt_${details.executionId}_${sequence}`,
      name,
      version: OBSERVABILITY_EVENT_VERSION,
      category: categoryForName(name),
      executionId: details.executionId,
      sequence,
      timestamp: (details.clock?.now() ?? new Date()).toISOString(),
      source: options.source ?? details.source,
      severity: options.severity ?? severityForName(name),
      payload: sanitizeEventPayload(payload, details.policy),
      metadata: sanitizeEventMetadata({ ...(details.metadata ?? {}), ...(options.metadata ?? {}) }, details.policy),
    });
    assertValidObservabilityEvent(event, details.policy);
    return event;
  },
});
