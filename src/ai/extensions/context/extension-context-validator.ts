import { createExtensionError, isExtensionHookName, isExtensionMetadata, type ExtensionContext } from '../models/index.js';
import { validateExtensionInput, createExtensionValidationResult, type ExtensionValidationResult } from '../validation/index.js';

export const validateExtensionContext = (context: ExtensionContext): ExtensionValidationResult => {
  const errors = [];
  if (context.schemaVersion !== '1.0') errors.push(createExtensionError('EXTENSION_CONTEXT_SCHEMA_INVALID', 'context', 'Context schemaVersion must be 1.0.'));
  if (context.extensionId.trim().length === 0) errors.push(createExtensionError('EXTENSION_CONTEXT_ID_REQUIRED', 'context', 'extensionId is required.'));
  if (!isExtensionHookName(context.hookName)) errors.push(createExtensionError('EXTENSION_CONTEXT_HOOK_INVALID', 'context', 'hookName is invalid.'));
  if (!isExtensionMetadata(context.metadata)) errors.push(createExtensionError('EXTENSION_CONTEXT_METADATA_INVALID', 'context', 'metadata is invalid.'));
  const input = validateExtensionInput(context);
  return createExtensionValidationResult({ valid: errors.length === 0 && input.valid, errors: Object.freeze([...errors, ...input.errors]), warnings: input.warnings });
};
