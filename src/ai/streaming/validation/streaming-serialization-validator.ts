import { Buffer } from 'node:buffer';

import { createStreamingValidationResult, streamingValidationError, type StreamingValidationResult } from './streaming-validation-result.js';
import type { StreamErrorPayload, StreamWarningPayload } from '../models/index.js';

const isUnsupportedObject = (value: object): boolean =>
  value instanceof Error ||
  value instanceof Map ||
  value instanceof Set ||
  value instanceof WeakMap ||
  value instanceof WeakSet ||
  value instanceof Promise ||
  value instanceof ArrayBuffer ||
  Buffer.isBuffer(value) ||
  (typeof (value as Readonly<{ pipe?: unknown }>).pipe === 'function');

const scanSerialization = (value: unknown, path: string, errors: StreamErrorPayload[], ancestors: WeakSet<object>): void => {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return;
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) errors.push(streamingValidationError('STREAM_SERIALIZATION_NUMBER', `${path} must be a finite number.`));
    return;
  }
  if (typeof value === 'bigint' || typeof value === 'symbol' || typeof value === 'function' || value === undefined) {
    errors.push(streamingValidationError('STREAM_SERIALIZATION_UNSUPPORTED_VALUE', `${path} contains an unsupported value.`));
    return;
  }
  if (typeof value !== 'object') return;
  if (ancestors.has(value)) {
    errors.push(streamingValidationError('STREAM_SERIALIZATION_CIRCULAR', `${path} contains a circular reference.`));
    return;
  }
  ancestors.add(value);
  if (isUnsupportedObject(value)) {
    errors.push(streamingValidationError('STREAM_SERIALIZATION_UNSUPPORTED_OBJECT', `${path} contains an unsupported object.`));
    ancestors.delete(value);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => scanSerialization(item, `${path}.${index}`, errors, ancestors));
    ancestors.delete(value);
    return;
  }
  for (const [key, nested] of Object.entries(value as Readonly<Record<string, unknown>>)) {
    scanSerialization(nested, `${path}.${key}`, errors, ancestors);
  }
  ancestors.delete(value);
};

export const validateStreamingSerialization = (value: unknown): StreamingValidationResult => {
  const warnings: StreamWarningPayload[] = [];
  const errors: StreamErrorPayload[] = [];
  scanSerialization(value, 'streaming', errors, new WeakSet<object>());
  try {
    JSON.stringify(value);
  } catch {
    errors.push(streamingValidationError('STREAM_SERIALIZATION_JSON', 'Streaming output must be JSON serializable.'));
  }
  return createStreamingValidationResult(warnings, errors);
};
