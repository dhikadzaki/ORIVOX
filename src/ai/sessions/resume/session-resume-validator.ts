import { createSessionError, isSessionMetadata, isSessionStatus, type SessionError, type SessionResumeCursor } from '../models/index.js';

export type SessionResumeValidationResult = Readonly<{
  valid: boolean;
  errors: readonly SessionError[];
}>;

export const validateSessionResumeCursor = (cursor: SessionResumeCursor): SessionResumeValidationResult => {
  const errors: SessionError[] = [];
  if (cursor.sessionId.trim().length === 0) errors.push(createSessionError('SESSION_RESUME_SESSION_ID_REQUIRED', 'resume', 'sessionId is required.'));
  if (cursor.lastKnownStatus !== undefined && !isSessionStatus(cursor.lastKnownStatus)) errors.push(createSessionError('SESSION_RESUME_STATUS_INVALID', 'resume', 'lastKnownStatus is invalid.'));
  if (cursor.lastStreamSequence !== undefined && (!Number.isInteger(cursor.lastStreamSequence) || cursor.lastStreamSequence < 0)) errors.push(createSessionError('SESSION_RESUME_SEQUENCE_INVALID', 'resume', 'lastStreamSequence must be a non-negative integer.'));
  if (!isSessionMetadata(cursor.metadata)) errors.push(createSessionError('SESSION_RESUME_METADATA_INVALID', 'resume', 'metadata is invalid.'));
  return Object.freeze({ valid: errors.length === 0, errors: Object.freeze(errors) });
};
