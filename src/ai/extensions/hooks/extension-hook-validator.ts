import { createExtensionError, isExtensionCapability, isExtensionHookName, isExtensionMetadata, isExtensionPermission, type ExtensionHook } from '../models/index.js';
import { validateExtensionInput, createExtensionValidationResult, type ExtensionValidationResult } from '../validation/index.js';

export const validateExtensionHook = (hook: ExtensionHook): ExtensionValidationResult => {
  const errors = [];
  if (hook.hookId.trim().length === 0) errors.push(createExtensionError('EXTENSION_HOOK_ID_REQUIRED', 'hook', 'hookId is required.'));
  if (!isExtensionHookName(hook.hookName)) errors.push(createExtensionError('EXTENSION_HOOK_NAME_INVALID', 'hook', 'hookName is invalid.'));
  for (const capability of hook.requiredCapabilities) if (!isExtensionCapability(capability)) errors.push(createExtensionError('EXTENSION_HOOK_CAPABILITY_INVALID', 'hook', 'Hook capability is invalid.'));
  for (const permission of hook.requiredPermissions) if (!isExtensionPermission(permission)) errors.push(createExtensionError('EXTENSION_HOOK_PERMISSION_INVALID', 'hook', 'Hook permission is invalid.'));
  if (!isExtensionMetadata(hook.metadata)) errors.push(createExtensionError('EXTENSION_HOOK_METADATA_INVALID', 'hook', 'Hook metadata is invalid.'));
  const input = validateExtensionInput(hook);
  return createExtensionValidationResult({ valid: errors.length === 0 && input.valid, errors: Object.freeze([...errors, ...input.errors]), warnings: input.warnings });
};
