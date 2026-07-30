import { containsSensitiveText } from '../../../infrastructure/security/redaction.js';
import { createExtensionError, type ExtensionError } from '../models/index.js';
import { createExtensionValidationResult, type ExtensionValidationResult } from './extension-validation-result.js';

const FORBIDDEN_KEY_PATTERN = /(?:raw[-_]?prompt|system[-_]?prompt|developer[-_]?prompt|raw[-_]?provider[-_]?response|chain[-_]?of[-_]?thought|secret|api[-_]?key|authorization|cookie|password|token|stack|remote[-_]?code|shell[-_]?command|handler[-_]?internals)/iu;

const visit = (value: unknown, seen: WeakSet<object>, errors: ExtensionError[]): void => {
  if (typeof value === 'string') {
    if (containsSensitiveText(value)) errors.push(createExtensionError('EXTENSION_SECURITY_UNSAFE_VALUE', 'security', 'Extension data contains unsafe sensitive text.'));
    return;
  }
  if (typeof value === 'function') {
    errors.push(createExtensionError('EXTENSION_SECURITY_EXECUTABLE_VALUE', 'security', 'Extension data must not contain executable values.'));
    return;
  }
  if (value === null || typeof value !== 'object') return;
  if (Object.getPrototypeOf(value) !== Object.prototype && !Array.isArray(value)) {
    errors.push(createExtensionError('EXTENSION_SECURITY_UNSAFE_OBJECT', 'security', 'Extension data contains a non-plain object.'));
    return;
  }
  if (seen.has(value)) return;
  seen.add(value);
  for (const [key, nested] of Object.entries(value as Readonly<Record<string, unknown>>)) {
    if (FORBIDDEN_KEY_PATTERN.test(key) || containsSensitiveText(key)) {
      errors.push(createExtensionError('EXTENSION_SECURITY_UNSAFE_KEY', 'security', 'Extension data contains an unsafe sensitive key.'));
    }
    visit(nested, seen, errors);
  }
};

export const validateExtensionSecurity = (value: unknown): ExtensionValidationResult => {
  const errors: ExtensionError[] = [];
  visit(value, new WeakSet<object>(), errors);
  return createExtensionValidationResult({ valid: errors.length === 0, errors: Object.freeze(errors) });
};
