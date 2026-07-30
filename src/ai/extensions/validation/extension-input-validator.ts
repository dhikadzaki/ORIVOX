import { validateExtensionSecurity } from './extension-security-validator.js';
import { validateExtensionSerialization } from './extension-serialization-validator.js';
import { createExtensionValidationResult, type ExtensionValidationResult } from './extension-validation-result.js';

export const validateExtensionInput = (value: unknown): ExtensionValidationResult => {
  const security = validateExtensionSecurity(value);
  const serialization = validateExtensionSerialization(value);
  return createExtensionValidationResult({
    valid: security.valid && serialization.valid,
    warnings: Object.freeze([...security.warnings, ...serialization.warnings]),
    errors: Object.freeze([...security.errors, ...serialization.errors]),
  });
};

export const validateExtensionOutput = validateExtensionInput;
