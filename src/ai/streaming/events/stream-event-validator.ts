import {
  STREAM_SCHEMA_VERSION,
  isStreamConsumerVisibility,
  isStreamDeliveryMode,
  isStreamEventName,
  isStreamEventType,
  isStreamMetadata,
  type StreamEnvelope,
} from '../models/index.js';

export type StreamEventValidationResult = Readonly<{
  valid: boolean;
  errors: readonly string[];
}>;

const FORBIDDEN_FIELD_PATTERN = /raw[_-]?prompt|system[_-]?prompt|developer[_-]?prompt|raw[_-]?response|provider[_-]?response|chain[_-]?of[_-]?thought|reasoning[_-]?trace|secret|password|api[_-]?key|authorization|cookie|stack[_-]?trace|sdk[_-]?object/iu;

const scanForbiddenFields = (value: unknown, path: string, errors: string[], seen: WeakSet<object>): void => {
  if (value === null || typeof value !== 'object') return;
  if (seen.has(value)) return;
  seen.add(value);
  if (Array.isArray(value)) {
    value.forEach((item, index) => scanForbiddenFields(item, `${path}.${index}`, errors, seen));
    return;
  }
  for (const [key, nested] of Object.entries(value as Readonly<Record<string, unknown>>)) {
    const nestedPath = `${path}.${key}`;
    if (FORBIDDEN_FIELD_PATTERN.test(key)) errors.push(`${nestedPath}: forbidden field`);
    scanForbiddenFields(nested, nestedPath, errors, seen);
  }
};

export const streamEventTypeForName = (eventName: string): string => {
  if (eventName.startsWith('stream.') && ['stream.created', 'stream.opened', 'stream.activated', 'stream.draining', 'stream.completed', 'stream.failed', 'stream.closed'].includes(eventName)) return 'stream.lifecycle';
  if (eventName === 'stream.warning') return 'stream.warning';
  if (eventName === 'stream.error') return 'stream.error';
  if (eventName === 'stream.heartbeat' || eventName === 'stream.noop' || eventName.startsWith('execution.')) return 'stream.progress';
  if (eventName.startsWith('content.')) return 'stream.content_chunk';
  if (eventName.startsWith('observation.')) return 'stream.observation';
  if (eventName.startsWith('metrics.')) return 'stream.metrics';
  if (eventName.startsWith('diagnostics.')) return 'stream.diagnostics';
  if (eventName.startsWith('report.')) return 'stream.report';
  if (eventName.startsWith('governance.')) return 'stream.governance';
  return 'stream.observation';
};

const streamEventNameMatchesType = (eventName: string, eventType: string): boolean => {
  if (['stream.completed', 'stream.failed', 'stream.closed'].includes(eventName) && eventType === 'stream.completion') return true;
  return eventType === streamEventTypeForName(eventName);
};

export const validateStreamEvent = (envelope: StreamEnvelope): StreamEventValidationResult => {
  const errors: string[] = [];
  if (envelope.schemaVersion !== STREAM_SCHEMA_VERSION) errors.push('schemaVersion is unsupported');
  if (envelope.streamId.trim().length === 0) errors.push('streamId is required');
  if (envelope.executionId.trim().length === 0) errors.push('executionId is required');
  if (envelope.eventId.trim().length === 0) errors.push('eventId is required');
  if (!Number.isInteger(envelope.sequence) || envelope.sequence < 0) errors.push('sequence must be a non-negative integer');
  if (!isStreamEventType(envelope.eventType)) errors.push('eventType is invalid');
  if (!isStreamEventName(envelope.eventName)) errors.push('eventName is invalid');
  if (isStreamEventName(envelope.eventName) && !streamEventNameMatchesType(envelope.eventName, envelope.eventType)) errors.push('eventName does not match eventType');
  if (!isStreamConsumerVisibility(envelope.visibility)) errors.push('visibility is invalid');
  if (!isStreamDeliveryMode(envelope.deliveryMode)) errors.push('deliveryMode is invalid');
  if (envelope.payload === undefined || envelope.payload === null) errors.push('payload is required');
  if (!isStreamMetadata(envelope.metadata)) errors.push('metadata must contain only primitive JSON-safe values');
  scanForbiddenFields(envelope, 'envelope', errors, new WeakSet<object>());
  return Object.freeze({ valid: errors.length === 0, errors: Object.freeze(errors) });
};
