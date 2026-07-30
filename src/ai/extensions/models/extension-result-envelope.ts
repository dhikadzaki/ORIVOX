import type { ExtensionError } from './extension-error.js';
import type { ExtensionHookName } from './extension-hook.js';
import type { ExtensionMetadata } from './extension-metadata.js';
import type { ExtensionResult, ExtensionResultStatus } from './extension-result.js';
import type { ExtensionWarning } from './extension-warning.js';

export type ExtensionResultEnvelope = Readonly<{
  schemaVersion: string;
  extensionId: string;
  invocationId: string;
  hookName: ExtensionHookName;
  status: ExtensionResultStatus;
  result: ExtensionResult;
  warnings: readonly ExtensionWarning[];
  errors: readonly ExtensionError[];
  metadata: ExtensionMetadata;
}>;
