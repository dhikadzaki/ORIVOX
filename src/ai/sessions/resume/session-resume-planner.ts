import { createSessionMetadata, type SessionResumeCursor, type SessionResumePlan, type SessionState } from '../models/index.js';
import type { SessionError } from '../models/index.js';
import { validateSessionResumeCursor } from './session-resume-validator.js';

export type SessionResumePlannerResult = Readonly<{
  plan: SessionResumePlan;
  valid: boolean;
  errors: readonly SessionError[];
}>;

export const planSessionResume = (state: SessionState, cursor: SessionResumeCursor): SessionResumePlannerResult => {
  const validation = validateSessionResumeCursor(cursor);
  const requiredBindings = state.bindings
    .filter((binding) => binding.status === 'active')
    .map((binding) => binding.bindingId)
    .sort((left, right) => left.localeCompare(right));
  const resumable = validation.valid && state.sessionId === cursor.sessionId && !['closed', 'expired'].includes(state.status);
  const plan: SessionResumePlan = Object.freeze({
    sessionId: cursor.sessionId,
    resumable,
    targetStatus: resumable ? (state.status === 'suspended' ? 'idle' : state.status) : state.status,
    requiredBindings: Object.freeze(requiredBindings),
    safeMessage: resumable ? 'Session coordination can be resumed safely.' : 'Session coordination cannot be resumed.',
    metadata: createSessionMetadata(cursor.metadata),
  });
  return Object.freeze({ plan, valid: validation.valid, errors: validation.errors });
};
