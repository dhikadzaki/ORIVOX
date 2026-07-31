import type { EventMetadata, EventPayload, EventPayloadValue } from './event.types.js';
import type { EventPolicy } from './event.types.js';
import { containsSensitiveText, redactText } from '../../../infrastructure/security/redaction.js';

const REDACTED = '[REDACTED]';
const SENSITIVE_KEY = /api[_-]?key|access[_-]?token|refresh[_-]?token|authorization|password|secret|credential|cookie|session|private[_-]?key|client[_-]?secret|token/iu;
const DANGEROUS_KEYS = new Set(['__proto__', 'prototype', 'constructor']);

const freezeValue = (value: EventPayloadValue): EventPayloadValue => {
  if (Array.isArray(value)) return Object.freeze(value.map(freezeValue));
  if (typeof value === 'object' && value !== null) {
    const frozen: Record<string, EventPayloadValue> = {};
    for (const [key, entry] of Object.entries(value)) frozen[key] = freezeValue(entry);
    return Object.freeze(frozen);
  }
  return value;
};

const sanitizeValue = (
  value: unknown,
  policy: EventPolicy,
  depth: number,
  seen: WeakSet<object>
): EventPayloadValue => {
  if (value === null || typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    if (!containsSensitiveText(value)) return value;
    const redacted = redactText(value);
    return containsSensitiveText(redacted) ? REDACTED : redacted;
  }
  if (typeof value === 'number') return Number.isFinite(value) ? value : REDACTED;
  if (typeof value === 'bigint') return value.toString();
  if (typeof value === 'function' || typeof value === 'symbol' || typeof value === 'undefined') return REDACTED;
  if (value instanceof Error) return Object.freeze({ name: value.name, message: value.message });
  if (typeof value !== 'object') return String(value);
  if (seen.has(value)) return REDACTED;
  if (depth >= policy.maximumObjectDepth) return REDACTED;
  seen.add(value);
  if (Array.isArray(value)) {
    return Object.freeze(value.slice(0, policy.maximumArrayLength).map((item) => sanitizeValue(item, policy, depth + 1, seen)));
  }
  const result: Record<string, EventPayloadValue> = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (DANGEROUS_KEYS.has(key)) continue;
    result[key] = SENSITIVE_KEY.test(key) ? REDACTED : sanitizeValue(entry, policy, depth + 1, seen);
  }
  return Object.freeze(result);
};

export const sanitizeEventPayload = (
  payload: Record<string, unknown> | undefined,
  policy: EventPolicy
): EventPayload => {
  const safe = sanitizeValue(payload ?? {}, policy, 0, new WeakSet());
  return freezeValue(safe) as EventPayload;
};

export const sanitizeEventMetadata = (
  metadata: Record<string, unknown> | undefined,
  policy: EventPolicy
): EventMetadata => {
  const sanitized = sanitizeEventPayload(metadata, policy);
  return Object.freeze(Object.fromEntries(Object.entries(sanitized).slice(0, policy.maximumMetadataKeys))) as EventMetadata;
};
