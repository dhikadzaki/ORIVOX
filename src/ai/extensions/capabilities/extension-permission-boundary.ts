import { FORBIDDEN_EXTENSION_PERMISSIONS, createExtensionError, isExtensionPermission, type ExtensionPermission } from '../models/index.js';
import { createExtensionValidationResult, type ExtensionValidationResult } from '../validation/index.js';

export const validateExtensionPermissionBoundary = (permissions: readonly string[]): ExtensionValidationResult => {
  const errors = [];
  for (const permission of permissions) {
    if ((FORBIDDEN_EXTENSION_PERMISSIONS as readonly string[]).includes(permission)) errors.push(createExtensionError('EXTENSION_PERMISSION_FORBIDDEN', 'permission', 'Forbidden extension permission.'));
    if (!isExtensionPermission(permission)) errors.push(createExtensionError('EXTENSION_PERMISSION_UNKNOWN', 'permission', 'Unknown extension permission.'));
  }
  return createExtensionValidationResult({ valid: errors.length === 0, errors: Object.freeze(errors) });
};

export const permissionsArePolicyLabelsOnly = (_permissions: readonly ExtensionPermission[]): true => true;
