import { OBSERVABILITY_EVENT_VERSION, isObservabilityEventName } from './event-names.js';
import { EventSystemError } from './event-errors.js';
import type { EventPolicy, EventPayloadValue, ObservabilityEvent } from './event.types.js';

const DANGEROUS_KEYS = new Set(['__proto__', 'prototype', 'constructor']);

const byteLength = (value: unknown): number => new TextEncoder().encode(JSON.stringify(value)).byteLength;

const validIso = (value: string): boolean => {
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) && new Date(parsed).toISOString() === value;
};

const validateValue = (
  value: EventPayloadValue,
  policy: EventPolicy,
  path: string,
  depth: number,
  errors: string[]
): void => {
  if (depth > policy.maximumObjectDepth) {
    errors.push(`${path}: maximum object depth exceeded`);
    return;
  }
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return;
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) errors.push(`${path}: number must be finite`);
    return;
  }
  if (Array.isArray(value)) {
    if (value.length > policy.maximumArrayLength) errors.push(`${path}: array is too large`);
    value.forEach((entry, index) => validateValue(entry, policy, `${path}[${index}]`, depth + 1, errors));
    return;
  }
  if (typeof value !== 'object') {
    errors.push(`${path}: unsupported value type`);
    return;
  }
  for (const [key, entry] of Object.entries(value)) {
    if (DANGEROUS_KEYS.has(key)) errors.push(`${path}.${key}: prohibited key`);
    validateValue(entry, policy, `${path}.${key}`, depth + 1, errors);
  }
};

export const validateObservabilityEvent = (
  event: ObservabilityEvent,
  policy: EventPolicy
): readonly string[] => {
  const errors: string[] = [];
  if (typeof event.id !== 'string' || event.id.trim().length === 0) errors.push('id is required');
  if (!isObservabilityEventName(event.name)) errors.push('event name is unknown');
  if (event.version !== OBSERVABILITY_EVENT_VERSION || event.version !== policy.eventVersion) errors.push('event version is unsupported');
  if (typeof event.executionId !== 'string' || event.executionId.trim().length === 0) errors.push('executionId is required');
  if (!Number.isInteger(event.sequence) || event.sequence < 0) errors.push('sequence must be a non-negative integer');
  if (typeof event.timestamp !== 'string' || !validIso(event.timestamp)) errors.push('timestamp must be canonical ISO-8601');
  if (!['execution', 'stage', 'provider', 'parser', 'safety', 'enrichment', 'confidence', 'fallback', 'system'].includes(event.category)) errors.push('category is invalid');
  if (!['debug', 'info', 'warning', 'error', 'critical'].includes(event.severity)) errors.push('severity is invalid');
  if (typeof event.source !== 'string' || event.source.trim().length === 0 || event.source.length > 120) errors.push('source is invalid');
  if (Object.keys(event.metadata).length > policy.maximumMetadataKeys) errors.push('metadata contains too many keys');
  validateValue(event.payload, policy, '$.payload', 0, errors);
  validateValue(event.metadata, policy, '$.metadata', 0, errors);
  if (byteLength(event.payload) > policy.maximumPayloadBytes) errors.push('payload size limit exceeded');
  return Object.freeze(errors);
};

export const assertValidObservabilityEvent = (event: ObservabilityEvent, policy: EventPolicy): void => {
  const errors = validateObservabilityEvent(event, policy);
  if (errors.length > 0) {
    throw new EventSystemError({
      code: errors.some((error) => error.includes('size')) ? 'EVENT_SIZE_LIMIT_EXCEEDED' : 'EVENT_VALIDATION_FAILED',
      message: errors.join('; '),
      eventName: event.name,
      executionId: event.executionId,
    });
  }
};
