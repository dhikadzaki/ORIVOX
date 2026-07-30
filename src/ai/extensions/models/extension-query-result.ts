import type { ExtensionError } from './extension-error.js';
import type { ExtensionMetadata } from './extension-metadata.js';
import type { ExtensionWarning } from './extension-warning.js';

export type ExtensionQueryResult<TValue> = Readonly<{
  found: boolean;
  value?: TValue;
  warnings: readonly ExtensionWarning[];
  errors: readonly ExtensionError[];
  metadata: ExtensionMetadata;
}>;
