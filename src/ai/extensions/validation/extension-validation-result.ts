import type { ExtensionError, ExtensionWarning } from '../models/index.js';

export type ExtensionValidationResult = Readonly<{
  valid: boolean;
  warnings: readonly ExtensionWarning[];
  errors: readonly ExtensionError[];
}>;

export const createExtensionValidationResult = (
  details: Partial<ExtensionValidationResult> = {},
): ExtensionValidationResult => Object.freeze({
  valid: details.valid ?? (details.errors ?? []).length === 0,
  warnings: Object.freeze([...(details.warnings ?? [])]),
  errors: Object.freeze([...(details.errors ?? [])]),
});
