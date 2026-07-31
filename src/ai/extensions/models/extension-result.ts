import type { ExtensionError } from './extension-error.js';
import type { ExtensionMetadata } from './extension-metadata.js';
import type { ExtensionWarning } from './extension-warning.js';

export type ExtensionResultStatus = 'success' | 'warning' | 'failed' | 'rejected' | 'not_applicable';

export const EXTENSION_RESULT_STATUSES = Object.freeze([
  'success',
  'warning',
  'failed',
  'rejected',
  'not_applicable',
] as const satisfies readonly ExtensionResultStatus[]);

export type ExtensionResult = Readonly<{
  status: ExtensionResultStatus;
  safeSummary: string;
  annotations: readonly string[];
  warnings: readonly ExtensionWarning[];
  errors: readonly ExtensionError[];
  metadata: ExtensionMetadata;
}>;

export const isExtensionResultStatus = (value: unknown): value is ExtensionResultStatus =>
  typeof value === 'string' && EXTENSION_RESULT_STATUSES.includes(value as ExtensionResultStatus);
