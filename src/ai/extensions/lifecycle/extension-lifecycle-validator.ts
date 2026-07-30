import { createExtensionError, isExtensionStatus } from '../models/index.js';
import { createExtensionValidationResult, type ExtensionValidationResult } from '../validation/index.js';
import { canTransitionExtensionStatus } from './extension-lifecycle-rules.js';
import type { ExtensionLifecycleTransition } from './extension-lifecycle-transition.js';

export const validateExtensionLifecycleTransition = (transition: ExtensionLifecycleTransition): ExtensionValidationResult => {
  const errors = [];
  if (transition.extensionId.trim().length === 0) errors.push(createExtensionError('EXTENSION_LIFECYCLE_ID_REQUIRED', 'lifecycle', 'extensionId is required.'));
  if (!isExtensionStatus(transition.from)) errors.push(createExtensionError('EXTENSION_LIFECYCLE_FROM_INVALID', 'lifecycle', 'from status is invalid.'));
  if (!isExtensionStatus(transition.to)) errors.push(createExtensionError('EXTENSION_LIFECYCLE_TO_INVALID', 'lifecycle', 'to status is invalid.'));
  if (!canTransitionExtensionStatus(transition.from, transition.to)) errors.push(createExtensionError('EXTENSION_LIFECYCLE_TRANSITION_FORBIDDEN', 'lifecycle', `Transition ${transition.from} -> ${transition.to} is forbidden.`));
  if (!transition.allowed) errors.push(createExtensionError('EXTENSION_LIFECYCLE_TRANSITION_NOT_ALLOWED', 'lifecycle', 'Transition is marked not allowed.'));
  return createExtensionValidationResult({ valid: errors.length === 0, errors: Object.freeze(errors) });
};
