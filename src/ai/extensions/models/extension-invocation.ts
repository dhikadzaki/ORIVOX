import type { ExtensionContext } from './extension-context.js';
import type { ExtensionHookName } from './extension-hook.js';
import type { ExtensionMetadata } from './extension-metadata.js';

export type ExtensionInvocationStatus = 'planned' | 'validated' | 'invoked' | 'completed' | 'failed' | 'rejected' | 'skipped';

export type ExtensionInvocation = Readonly<{
  invocationId: string;
  extensionId: string;
  hookName: ExtensionHookName;
  context: ExtensionContext;
  status: ExtensionInvocationStatus;
  metadata: ExtensionMetadata;
}>;
