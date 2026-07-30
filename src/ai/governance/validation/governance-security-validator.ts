import type { GovernanceError, GovernanceWarning } from '../models/index.js';
import { createValidationResult, validationError, type GovernanceValidationResult } from './governance-validation-result.js';
import { containsSensitiveText } from '../../../infrastructure/security/redaction.js';

const FORBIDDEN_KEY_PATTERN = /api[_-]?key|access[_-]?token|refresh[_-]?token|authorization|password|secret|credential|cookie|set-cookie|private[_-]?key|client[_-]?secret|sdk[_-]?object|raw[_-]?prompt|system[_-]?prompt|developer[_-]?prompt|raw[_-]?response|provider[_-]?response|chain[_-]?of[_-]?thought|reasoning[_-]?trace|stack[_-]?trace|unsafe[_-]?output/iu;
const FORBIDDEN_VALUE_PATTERN = /api[_-]?key|bearer\s+[a-z0-9._-]+|authorization|password|secret|raw prompt|raw response|chain of thought|reasoning trace|sdk object|stack trace/iu;

const isPlainRecord = (value: unknown): value is Readonly<Record<string, unknown>> => {
  if (value === null || typeof value !== 'object') return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
};

const scanValue = (value: unknown, path: string, errors: GovernanceError[], seen: WeakSet<object>): void => {
  if (typeof value === 'string') {
    if (FORBIDDEN_VALUE_PATTERN.test(value) || containsSensitiveText(value)) errors.push(validationError('GOVERNANCE_SECURITY_UNSAFE_VALUE', 'Governance output contains unsafe sensitive text.', path));
    return;
  }
  if (value === null || typeof value === 'number' || typeof value === 'boolean' || value === undefined) return;
  if (typeof value === 'function') {
    errors.push(validationError('GOVERNANCE_SECURITY_FUNCTION_VALUE', 'Governance output must not contain functions.', path));
    return;
  }
  if (typeof value !== 'object') return;
  if (seen.has(value)) return;
  seen.add(value);
  if (Array.isArray(value)) {
    value.forEach((item, index) => scanValue(item, `${path}.${index}`, errors, seen));
    return;
  }
  if (!isPlainRecord(value)) {
    errors.push(validationError('GOVERNANCE_SECURITY_UNSAFE_OBJECT', 'Governance output must contain only plain JSON-safe objects.', path));
    return;
  }
  for (const [key, nested] of Object.entries(value)) {
    const nestedPath = `${path}.${key}`;
    if (FORBIDDEN_KEY_PATTERN.test(key)) errors.push(validationError('GOVERNANCE_SECURITY_UNSAFE_KEY', 'Governance output contains unsafe sensitive key.', nestedPath));
    scanValue(nested, nestedPath, errors, seen);
  }
};

export const validateGovernanceSecurity = (value: unknown): GovernanceValidationResult => {
  const warnings: GovernanceWarning[] = [];
  const errors: GovernanceError[] = [];
  scanValue(value, 'governance', errors, new WeakSet<object>());
  return createValidationResult(warnings, errors);
};
