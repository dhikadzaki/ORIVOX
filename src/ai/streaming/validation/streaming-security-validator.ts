import { createStreamingValidationResult, streamingValidationError, type StreamingValidationResult } from './streaming-validation-result.js';
import type { StreamErrorPayload, StreamWarningPayload } from '../models/index.js';
import { containsSensitiveText } from '../../../infrastructure/security/redaction.js';

const FORBIDDEN_KEY_PATTERN = /api[_-]?key|access[_-]?token|refresh[_-]?token|authorization|password|secret|credential|cookie|set-cookie|private[_-]?key|client[_-]?secret|sdk[_-]?object|raw[_-]?prompt|system[_-]?prompt|developer[_-]?prompt|raw[_-]?response|provider[_-]?response|chain[_-]?of[_-]?thought|reasoning[_-]?trace|stack[_-]?trace|unsafe[_-]?output/iu;
const FORBIDDEN_VALUE_PATTERN = /api[_-]?key|bearer\s+[a-z0-9._-]+|authorization:\s*bearer|password\s*[:=]|secret\s*[:=]|raw prompt|raw response|chain of thought|reasoning trace|stack trace|provider sdk|exporter sdk/iu;

const isPlainRecord = (value: unknown): value is Readonly<Record<string, unknown>> => {
  if (value === null || typeof value !== 'object') return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
};

const scanSecurity = (value: unknown, path: string, errors: StreamErrorPayload[], seen: WeakSet<object>): void => {
  if (typeof value === 'string') {
    if (FORBIDDEN_VALUE_PATTERN.test(value) || containsSensitiveText(value)) errors.push(streamingValidationError('STREAM_SECURITY_UNSAFE_VALUE', `${path} contains sensitive text.`));
    return;
  }
  if (value === null || typeof value === 'number' || typeof value === 'boolean' || value === undefined) return;
  if (typeof value === 'function') {
    errors.push(streamingValidationError('STREAM_SECURITY_FUNCTION', `${path} contains a function.`));
    return;
  }
  if (typeof value !== 'object') return;
  if (seen.has(value)) return;
  seen.add(value);
  if (Array.isArray(value)) {
    value.forEach((item, index) => scanSecurity(item, `${path}.${index}`, errors, seen));
    return;
  }
  if (!isPlainRecord(value)) {
    errors.push(streamingValidationError('STREAM_SECURITY_UNSAFE_OBJECT', `${path} contains a non-plain object.`));
    return;
  }
  for (const [key, nested] of Object.entries(value)) {
    const nestedPath = `${path}.${key}`;
    if (FORBIDDEN_KEY_PATTERN.test(key)) errors.push(streamingValidationError('STREAM_SECURITY_UNSAFE_KEY', `${nestedPath} is forbidden.`));
    scanSecurity(nested, nestedPath, errors, seen);
  }
};

export const validateStreamingSecurity = (value: unknown): StreamingValidationResult => {
  const warnings: StreamWarningPayload[] = [];
  const errors: StreamErrorPayload[] = [];
  scanSecurity(value, 'streaming', errors, new WeakSet<object>());
  return createStreamingValidationResult(warnings, errors);
};
