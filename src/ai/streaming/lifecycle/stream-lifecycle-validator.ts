import type { StreamLifecycleTransition } from '../models/index.js';
import { isStreamEventName, isStreamStatus } from '../models/index.js';
import { canTransitionStreamStatus } from './stream-lifecycle-rules.js';

export type StreamLifecycleValidationResult = Readonly<{
  valid: boolean;
  errors: readonly string[];
}>;

export const validateStreamLifecycleTransition = (
  transition: StreamLifecycleTransition,
): StreamLifecycleValidationResult => {
  const errors: string[] = [];
  if (transition.streamId.trim().length === 0) errors.push('streamId is required');
  if (transition.executionId.trim().length === 0) errors.push('executionId is required');
  if (!isStreamStatus(transition.from)) errors.push('from status is invalid');
  if (!isStreamStatus(transition.to)) errors.push('to status is invalid');
  if (!isStreamEventName(transition.eventName)) errors.push('eventName is invalid');
  if (!canTransitionStreamStatus(transition.from, transition.to)) errors.push(`transition ${transition.from} -> ${transition.to} is forbidden`);
  if (!transition.allowed) errors.push('transition is marked not allowed');
  return Object.freeze({ valid: errors.length === 0, errors: Object.freeze(errors) });
};
