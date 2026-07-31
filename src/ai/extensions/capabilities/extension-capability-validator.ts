import { FORBIDDEN_EXTENSION_CAPABILITIES, createExtensionError, isExtensionCapability, isExtensionPermission, type ExtensionManifest } from '../models/index.js';
import { createExtensionValidationResult, type ExtensionValidationResult } from '../validation/index.js';

export const validateExtensionCapabilities = (manifest: ExtensionManifest): ExtensionValidationResult => {
  const errors = [];
  for (const capability of manifest.capabilities as readonly string[]) {
    if (!isExtensionCapability(capability)) errors.push(createExtensionError('EXTENSION_CAPABILITY_UNKNOWN', 'capability', 'Unknown extension capability.'));
    if ((FORBIDDEN_EXTENSION_CAPABILITIES as readonly string[]).includes(capability)) errors.push(createExtensionError('EXTENSION_CAPABILITY_FORBIDDEN', 'capability', 'Forbidden extension capability.'));
  }
  for (const permission of manifest.permissions as readonly string[]) {
    if (!isExtensionPermission(permission)) errors.push(createExtensionError('EXTENSION_PERMISSION_UNKNOWN', 'permission', 'Unknown extension permission.'));
  }
  return createExtensionValidationResult({ valid: errors.length === 0, errors: Object.freeze(errors) });
};
