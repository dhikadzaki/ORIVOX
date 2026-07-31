import type { ExtensionHookName } from './extension-hook.js';
import type { ExtensionMetadata } from './extension-metadata.js';

export type ExtensionAuditEventType =
  | 'manifest.validated'
  | 'extension.registered'
  | 'extension.enabled'
  | 'extension.disabled'
  | 'invocation.planned'
  | 'invocation.completed'
  | 'invocation.failed'
  | 'invocation.rejected';

export type ExtensionAuditEvent = Readonly<{
  auditId: string;
  extensionId: string;
  invocationId?: string;
  hookName?: ExtensionHookName;
  eventType: ExtensionAuditEventType;
  safeSummary: string;
  metadata: ExtensionMetadata;
}>;
