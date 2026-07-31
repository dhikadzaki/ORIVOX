import type { GovernanceError, GovernanceWarning } from '../models/index.js';
import { createValidationResult, validationError, type GovernanceValidationResult } from './governance-validation-result.js';

const scanUnsupportedValue = (value: unknown, path: string, errors: GovernanceError[], ancestors: WeakSet<object>): void => {
  if (value === null || typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' || value === undefined) return;
  if (typeof value === 'function') {
    errors.push(validationError('GOVERNANCE_SERIALIZATION_FUNCTION', 'Governance output must not contain functions.', path));
    return;
  }
  if (typeof value !== 'object') return;
  if (ancestors.has(value)) {
    errors.push(validationError('GOVERNANCE_SERIALIZATION_CIRCULAR', 'Governance output must not contain circular references.', path));
    return;
  }
  ancestors.add(value);
  if (value instanceof Error || value instanceof Map || value instanceof Set || value instanceof WeakMap || value instanceof WeakSet || value instanceof Promise || value instanceof ArrayBuffer) {
    errors.push(validationError('GOVERNANCE_SERIALIZATION_UNSUPPORTED_OBJECT', 'Governance output contains an unsupported object type.', path));
    ancestors.delete(value);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => scanUnsupportedValue(item, `${path}.${index}`, errors, ancestors));
    ancestors.delete(value);
    return;
  }
  for (const [key, nested] of Object.entries(value as Readonly<Record<string, unknown>>)) {
    scanUnsupportedValue(nested, `${path}.${key}`, errors, ancestors);
  }
  ancestors.delete(value);
};

export const validateGovernanceSerialization = (value: unknown): GovernanceValidationResult => {
  const warnings: GovernanceWarning[] = [];
  const errors: GovernanceError[] = [];
  scanUnsupportedValue(value, 'governance', errors, new WeakSet<object>());
  try {
    JSON.stringify(value);
  } catch {
    errors.push(validationError('GOVERNANCE_SERIALIZATION_UNSAFE', 'Governance output must be JSON serializable.', 'json'));
  }
  return createValidationResult(warnings, errors);
};
