import type { EventPayloadValue } from '../events/index.js';
import type { MetricsPolicy, MetricsSafeMetadata } from './metrics.types.js';
import { containsSensitiveText } from '../../../infrastructure/security/redaction.js';

const SENSITIVE_KEY = /api[_-]?key|access[_-]?token|refresh[_-]?token|authorization|password|secret|credential|cookie|set-cookie|session|private[_-]?key|client[_-]?secret|rawPrompt|systemPrompt|developerPrompt|prompt|rawResponse|responseBody|requestBody|headers|stack|unsafeContent|chainOfThought|reasoningTrace/iu;
const DANGEROUS_KEYS = new Set(['__proto__', 'prototype', 'constructor']);

const isPlainObject = (value: unknown): value is Readonly<Record<string, unknown>> => {
  if (value === null || typeof value !== 'object') return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
};

const sanitizeValue = (value: unknown, policy: MetricsPolicy, depth: number, seen: WeakSet<object>): EventPayloadValue => {
  if (depth > policy.maximumMetadataDepth) return undefined;
  if (value === null || typeof value === 'boolean') return value;
  if (typeof value === 'string') return containsSensitiveText(value) ? undefined : value;
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined;
  if (typeof value !== 'object') return undefined;
  if (seen.has(value)) return undefined;
  seen.add(value);
  if (Array.isArray(value)) {
    const sanitized = value
      .slice(0, policy.maximumMetadataKeys)
      .map((item) => sanitizeValue(item, policy, depth + 1, seen))
      .filter((item) => item !== undefined);
    return Object.freeze(sanitized);
  }
  if (!isPlainObject(value)) return undefined;
  const safe: Record<string, EventPayloadValue> = {};
  for (const [key, descriptor] of Object.entries(Object.getOwnPropertyDescriptors(value)).slice(0, policy.maximumMetadataKeys)) {
    if (DANGEROUS_KEYS.has(key) || SENSITIVE_KEY.test(key) || !('value' in descriptor)) continue;
    const sanitized = sanitizeValue(descriptor.value, policy, depth + 1, seen);
    if (sanitized !== undefined) safe[key] = sanitized;
  }
  return Object.freeze(safe);
};

export const sanitizeMetricsMetadata = (metadata: MetricsSafeMetadata | undefined, policy: MetricsPolicy): MetricsSafeMetadata => {
  if (metadata === undefined) return Object.freeze({});
  const safe: Record<string, EventPayloadValue> = {};
  const seen = new WeakSet<object>();
  for (const [key, descriptor] of Object.entries(Object.getOwnPropertyDescriptors(metadata)).slice(0, policy.maximumMetadataKeys)) {
    if (DANGEROUS_KEYS.has(key) || SENSITIVE_KEY.test(key)) continue;
    if (!('value' in descriptor)) continue;
    const sanitized = sanitizeValue(descriptor.value, policy, 0, seen);
    if (sanitized !== undefined) safe[key] = sanitized;
  }
  return Object.freeze(safe);
};

export const containsForbiddenMetricContent = (value: unknown): boolean => {
  let text = '';
  try {
    if (typeof value === 'string') {
      text = value;
      return containsSensitiveText(text)
        || /rawPrompt|systemPrompt|developerPrompt|rawResponse|responseBody|requestBody|authorization|api[_-]?key|secret|password|access[_-]?token|refresh[_-]?token|chainOfThought|reasoningTrace/iu.test(text);
    }
    text = JSON.stringify(value) ?? '';
  } catch {
    return true;
  }
  return /rawPrompt|systemPrompt|developerPrompt|rawResponse|responseBody|requestBody|authorization|api[_-]?key|secret|password|access[_-]?token|refresh[_-]?token|chainOfThought|reasoningTrace/iu.test(text);
};
