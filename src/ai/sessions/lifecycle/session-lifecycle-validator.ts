import { createSessionError, isSessionStatus, type SessionError } from '../models/index.js';
import type { SessionLifecycleTransition } from './session-lifecycle-transition.js';
import { canTransitionSessionStatus } from './session-lifecycle-rules.js';

export type SessionLifecycleValidationResult = Readonly<{
  valid: boolean;
  errors: readonly SessionError[];
}>;

export const validateSessionLifecycleTransition = (transition: SessionLifecycleTransition): SessionLifecycleValidationResult => {
  const errors: SessionError[] = [];
  if (transition.sessionId.trim().length === 0) errors.push(createSessionError('SESSION_LIFECYCLE_SESSION_ID_REQUIRED', 'lifecycle', 'sessionId is required.'));
  if (!isSessionStatus(transition.from)) errors.push(createSessionError('SESSION_LIFECYCLE_FROM_INVALID', 'lifecycle', 'from status is invalid.'));
  if (!isSessionStatus(transition.to)) errors.push(createSessionError('SESSION_LIFECYCLE_TO_INVALID', 'lifecycle', 'to status is invalid.'));
  if (!canTransitionSessionStatus(transition.from, transition.to)) errors.push(createSessionError('SESSION_LIFECYCLE_TRANSITION_FORBIDDEN', 'lifecycle', `Transition ${transition.from} -> ${transition.to} is forbidden.`));
  if (!transition.allowed) errors.push(createSessionError('SESSION_LIFECYCLE_TRANSITION_NOT_ALLOWED', 'lifecycle', 'Transition is marked not allowed.'));
  return Object.freeze({ valid: errors.length === 0, errors: Object.freeze(errors) });
};
