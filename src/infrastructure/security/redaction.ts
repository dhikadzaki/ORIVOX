const SECRET_KEY_PATTERN =
  /^(authorization|api[-_]?key|access[-_]?token|refresh[-_]?token|bearer[-_]?token|token|password|passwd|pwd|secret|credential|private[-_]?key|client[-_]?secret|.*(?:api[-_]?key|password|secret|credential).*)$/i;
const SENSITIVE_ASSIGNMENT_KEY =
  '(?:authorization|api[-_]?key|access[-_]?token|refresh[-_]?token|bearer[-_]?token|token|password|passwd|pwd|secret|credential|private[-_]?key|client[-_]?secret)';
const BEARER_PATTERN = /\bBearer\s+[A-Za-z0-9._~+/=-]{6,}/gi;
const OPENAI_KEY_PATTERN = /\bsk-(?:proj-)?[A-Za-z0-9_-]{8,}\b/g;
const GITHUB_TOKEN_PATTERN =
  /\b(?:gh[pousr]_[A-Za-z0-9_]{16,}|github_pat_[A-Za-z0-9_]{20,})\b/g;
const JWT_PATTERN =
  /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g;
const PRIVATE_KEY_PATTERN =
  /-----BEGIN\s+(?:RSA\s+|EC\s+|OPENSSH\s+)?PRIVATE\s+KEY-----[\s\S]*?-----END\s+(?:RSA\s+|EC\s+|OPENSSH\s+)?PRIVATE\s+KEY-----/g;
const ASSIGNMENT_PATTERN =
  new RegExp(`(["']?\\b${SENSITIVE_ASSIGNMENT_KEY}\\b["']?\\s*[:=]\\s*)(["'\`]?)[^"'\`\\s,;}]+(["'\`]?)`, 'gi');
const SENSITIVE_TEXT_PATTERNS: readonly RegExp[] = Object.freeze([
  /\bBearer\s+[A-Za-z0-9._~+/=-]{6,}/i,
  /\bsk-(?:proj-)?[A-Za-z0-9_-]{8,}\b/,
  /\b(?:gh[pousr]_[A-Za-z0-9_]{16,}|github_pat_[A-Za-z0-9_]{20,})\b/,
  /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/,
  /-----BEGIN\s+(?:RSA\s+|EC\s+|OPENSSH\s+)?PRIVATE\s+KEY-----/,
  new RegExp(`["']?\\b${SENSITIVE_ASSIGNMENT_KEY}\\b["']?\\s*[:=]\\s*["'\`]?[^"'\\s,;}]{4,}`, 'i'),
]);

export const containsSensitiveText = (value: string): boolean =>
  SENSITIVE_TEXT_PATTERNS.some((pattern) => pattern.test(value));

export const redactText = (
  value: string,
  knownSecrets: readonly string[] = []
): string => {
  let redacted = value
    .replace(PRIVATE_KEY_PATTERN, '[REDACTED_PRIVATE_KEY]')
    .replace(BEARER_PATTERN, 'Bearer [REDACTED]')
    .replace(OPENAI_KEY_PATTERN, '[REDACTED]')
    .replace(GITHUB_TOKEN_PATTERN, '[REDACTED]')
    .replace(JWT_PATTERN, '[REDACTED]')
    .replace(ASSIGNMENT_PATTERN, '$1$2[REDACTED]$3');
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
