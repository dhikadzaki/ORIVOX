import { createSessionError } from '../models/index.js';
import { createSessionValidationResult, type SessionValidationResult } from './session-validation-result.js';

const hasUnsupportedValue = (value: unknown, seen: WeakSet<object>): boolean => {
  if (typeof value === 'function' || typeof value === 'symbol' || typeof value === 'bigint') return true;
  if (value === null || typeof value !== 'object') return false;
  if (seen.has(value)) return true;
  if (value instanceof Error || value instanceof Map || value instanceof Set || value instanceof WeakMap || value instanceof WeakSet || value instanceof Promise) return true;
  seen.add(value);
  const unsupported = Array.isArray(value)
    ? value.some((item) => hasUnsupportedValue(item, seen))
    : Object.values(value as Readonly<Record<string, unknown>>).some((nested) => hasUnsupportedValue(nested, seen));
  seen.delete(value);
  return unsupported;
};

export const validateSessionSerialization = (value: unknown): SessionValidationResult => {
  const unsupported = hasUnsupportedValue(value, new WeakSet<object>());
  if (unsupported) {
    return createSessionValidationResult({
      valid: false,
      errors: Object.freeze([createSessionError('SESSION_SERIALIZATION_UNSAFE_VALUE', 'serialization', 'Session data must be JSON-safe and acyclic.')]),
    });
  }
  try {
    JSON.stringify(value);
  } catch {
    return createSessionValidationResult({
      valid: false,
      errors: Object.freeze([createSessionError('SESSION_SERIALIZATION_FAILED', 'serialization', 'Session data could not be serialized.')]),
    });
  }
  return createSessionValidationResult();
};
