import { createSessionError, isSessionMetadata, isSessionStatus, type SessionState } from '../models/index.js';
import { validateSessionSecurity } from './session-security-validator.js';
import { validateSessionSerialization } from './session-serialization-validator.js';
import { createSessionValidationResult, type SessionValidationResult } from './session-validation-result.js';

export const validateSessionStateInput = (state: SessionState): SessionValidationResult => {
  const errors = [];
  if (state.schemaVersion !== '1.0') errors.push(createSessionError('SESSION_SCHEMA_VERSION_INVALID', 'validation', 'Session schemaVersion must be 1.0.'));
  if (state.sessionId.trim().length === 0) errors.push(createSessionError('SESSION_ID_REQUIRED', 'validation', 'sessionId is required.'));
  if (!isSessionStatus(state.status)) errors.push(createSessionError('SESSION_STATUS_INVALID', 'validation', 'Session status is invalid.'));
  if (!Array.isArray(state.bindings)) errors.push(createSessionError('SESSION_BINDINGS_INVALID', 'validation', 'Session bindings must be an array.'));
  for (const binding of state.bindings) {
    if (binding.bindingId.trim().length === 0) errors.push(createSessionError('SESSION_BINDING_ID_REQUIRED', 'validation', 'Binding id is required.'));
    if (binding.sessionId !== state.sessionId) errors.push(createSessionError('SESSION_BINDING_SESSION_MISMATCH', 'validation', 'Binding sessionId must match session state.'));
    if (binding.targetId.trim().length === 0) errors.push(createSessionError('SESSION_BINDING_TARGET_REQUIRED', 'validation', 'Binding targetId is required.'));
    if (binding.safeLabel.trim().length === 0) errors.push(createSessionError('SESSION_BINDING_LABEL_REQUIRED', 'validation', 'Binding safeLabel is required.'));
  }
  if (!Array.isArray(state.warnings)) errors.push(createSessionError('SESSION_WARNINGS_INVALID', 'validation', 'Session warnings must be an array.'));
  if (!Array.isArray(state.errors)) errors.push(createSessionError('SESSION_ERRORS_INVALID', 'validation', 'Session errors must be an array.'));
  if (!isSessionMetadata(state.metadata)) errors.push(createSessionError('SESSION_METADATA_INVALID', 'validation', 'Session metadata must be shallow JSON-safe values.'));
  const security = validateSessionSecurity(state);
  const serialization = validateSessionSerialization(state);
  return createSessionValidationResult({
    valid: errors.length === 0 && security.valid && serialization.valid,
    errors: Object.freeze([...errors, ...security.errors, ...serialization.errors]),
  });
};
