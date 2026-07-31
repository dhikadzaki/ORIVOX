import { validateSessionSecurity } from './session-security-validator.js';
import { validateSessionSerialization } from './session-serialization-validator.js';
import { createSessionValidationResult, type SessionValidationResult } from './session-validation-result.js';

export const validateSessionOutput = (value: unknown): SessionValidationResult => {
  const security = validateSessionSecurity(value);
  const serialization = validateSessionSerialization(value);
  return createSessionValidationResult({
    valid: security.valid && serialization.valid,
    warnings: Object.freeze([...security.warnings, ...serialization.warnings]),
    errors: Object.freeze([...security.errors, ...serialization.errors]),
  });
};
