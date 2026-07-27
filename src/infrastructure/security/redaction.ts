const SECRET_KEY_PATTERN =
  /^(authorization|.*(?:api[-_]?key|token|password|secret|credential).*)$/i;
const BEARER_PATTERN = /\bBearer\s+[^\s,;]+/gi;
const OPENAI_KEY_PATTERN = /\bsk-[A-Za-z0-9_-]{8,}\b/g;
const ASSIGNMENT_PATTERN =
  /\b([A-Za-z0-9_-]*(?:api[-_]?key|token|password|secret|credential)[A-Za-z0-9_-]*)\b["']?\s*[:=]\s*["']?[^"'\s,;}]+["']?/gi;

export const redactText = (
  value: string,
  knownSecrets: readonly string[] = []
): string => {
  let redacted = value
    .replace(BEARER_PATTERN, 'Bearer [REDACTED]')
    .replace(OPENAI_KEY_PATTERN, '[REDACTED]')
    .replace(ASSIGNMENT_PATTERN, '$1=[REDACTED]');
  for (const secret of knownSecrets) {
    if (secret.length > 0) redacted = redacted.split(secret).join('[REDACTED]');
  }
  return redacted;
};

export const redactSensitive = (
  value: unknown,
  knownSecrets: readonly string[] = [],
  seen = new WeakSet<object>()
): unknown => {
  if (typeof value === 'string') return redactText(value, knownSecrets);
  if (typeof value !== 'object' || value === null) return value;
  if (seen.has(value)) return '[Circular]';
  seen.add(value);
  if (Array.isArray(value)) {
    return value.map((entry) => redactSensitive(entry, knownSecrets, seen));
  }
  const record: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) {
    record[key] = SECRET_KEY_PATTERN.test(key)
      ? '[REDACTED]'
      : redactSensitive(entry, knownSecrets, seen);
  }
  return record;
};
