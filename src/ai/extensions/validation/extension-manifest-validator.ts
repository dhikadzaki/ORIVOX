import {
  createExtensionError,
  isExtensionCapability,
  isExtensionHookName,
  isExtensionMetadata,
  isExtensionPermission,
  isExtensionStatus,
  isExtensionType,
  type ExtensionManifest,
} from '../models/index.js';
import { validateExtensionInput } from './extension-input-validator.js';
import { createExtensionValidationResult, type ExtensionValidationResult } from './extension-validation-result.js';

export const validateExtensionManifest = (manifest: ExtensionManifest): ExtensionValidationResult => {
  const errors = [];
  if (manifest.schemaVersion !== '1.0') errors.push(createExtensionError('EXTENSION_MANIFEST_SCHEMA_INVALID', 'manifest', 'Manifest schemaVersion must be 1.0.'));
  if (manifest.extensionId.trim().length === 0) errors.push(createExtensionError('EXTENSION_MANIFEST_ID_REQUIRED', 'manifest', 'extensionId is required.'));
  if (manifest.name.trim().length === 0) errors.push(createExtensionError('EXTENSION_MANIFEST_NAME_REQUIRED', 'manifest', 'name is required.'));
  if (manifest.version.trim().length === 0) errors.push(createExtensionError('EXTENSION_MANIFEST_VERSION_REQUIRED', 'manifest', 'version is required.'));
  if (!isExtensionType(manifest.type)) errors.push(createExtensionError('EXTENSION_MANIFEST_TYPE_INVALID', 'manifest', 'type is invalid.'));
  if (!isExtensionStatus(manifest.status)) errors.push(createExtensionError('EXTENSION_MANIFEST_STATUS_INVALID', 'manifest', 'status is invalid.'));
  if (manifest.description.trim().length === 0) errors.push(createExtensionError('EXTENSION_MANIFEST_DESCRIPTION_REQUIRED', 'manifest', 'description is required.'));
  for (const capability of manifest.capabilities) if (!isExtensionCapability(capability)) errors.push(createExtensionError('EXTENSION_CAPABILITY_INVALID', 'capability', 'Capability is invalid.'));
  for (const permission of manifest.permissions) if (!isExtensionPermission(permission)) errors.push(createExtensionError('EXTENSION_PERMISSION_INVALID', 'permission', 'Permission is invalid.'));
  for (const hook of manifest.hooks) {
    if (hook.hookId.trim().length === 0) errors.push(createExtensionError('EXTENSION_HOOK_ID_REQUIRED', 'hook', 'hookId is required.'));
    if (!isExtensionHookName(hook.hookName)) errors.push(createExtensionError('EXTENSION_HOOK_NAME_INVALID', 'hook', 'hookName is invalid.'));
    for (const capability of hook.requiredCapabilities) if (!manifest.capabilities.includes(capability)) errors.push(createExtensionError('EXTENSION_HOOK_CAPABILITY_UNDECLARED', 'hook', 'Hook capability must be declared by manifest.'));
    for (const permission of hook.requiredPermissions) if (!manifest.permissions.includes(permission)) errors.push(createExtensionError('EXTENSION_HOOK_PERMISSION_UNDECLARED', 'hook', 'Hook permission must be declared by manifest.'));
    if (!isExtensionMetadata(hook.metadata)) errors.push(createExtensionError('EXTENSION_HOOK_METADATA_INVALID', 'hook', 'Hook metadata must be shallow JSON-safe values.'));
  }
  if (!isExtensionMetadata(manifest.metadata)) errors.push(createExtensionError('EXTENSION_MANIFEST_METADATA_INVALID', 'manifest', 'Manifest metadata must be shallow JSON-safe values.'));
  const input = validateExtensionInput(manifest);
  return createExtensionValidationResult({
    valid: errors.length === 0 && input.valid,
    errors: Object.freeze([...errors, ...input.errors]),
    warnings: input.warnings,
  });
};
