import { containsSensitiveText } from '../../../infrastructure/security/redaction.js';
import { createSessionError, type SessionError } from '../models/index.js';
import { createSessionValidationResult, type SessionValidationResult } from './session-validation-result.js';

const FORBIDDEN_KEY_PATTERN = /(?:raw[-_]?prompt|system[-_]?prompt|developer[-_]?prompt|raw[-_]?provider[-_]?response|chain[-_]?of[-_]?thought|secret|api[-_]?key|authorization|cookie|password|token|stack)/iu;

const visit = (value: unknown, seen: WeakSet<object>, errors: SessionError[]): void => {
  if (typeof value === 'string') {
    if (containsSensitiveText(value)) errors.push(createSessionError('SESSION_SECURITY_UNSAFE_VALUE', 'security', 'Session data contains unsafe sensitive text.'));
    return;
  }
  if (value === null || typeof value !== 'object') return;
  if (Object.getPrototypeOf(value) !== Object.prototype && !Array.isArray(value)) {
    errors.push(createSessionError('SESSION_SECURITY_UNSAFE_OBJECT', 'security', 'Session data contains a non-plain object.'));
    return;
  }
  if (seen.has(value)) return;
  seen.add(value);
  for (const [key, nested] of Object.entries(value as Readonly<Record<string, unknown>>)) {
    if (FORBIDDEN_KEY_PATTERN.test(key) || containsSensitiveText(key)) {
      errors.push(createSessionError('SESSION_SECURITY_UNSAFE_KEY', 'security', 'Session data contains an unsafe sensitive key.'));
    }
    visit(nested, seen, errors);
  }
};

export const validateSessionSecurity = (value: unknown): SessionValidationResult => {
  const errors: SessionError[] = [];
  visit(value, new WeakSet<object>(), errors);
  return createSessionValidationResult({
    valid: errors.length === 0,
    errors: Object.freeze(errors),
  });
};
