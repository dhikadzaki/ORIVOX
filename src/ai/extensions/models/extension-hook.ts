import type { ExtensionCapability } from './extension-capability.js';
import type { ExtensionMetadata } from './extension-metadata.js';
import type { ExtensionPermission } from './extension-permission.js';

export type ExtensionHookName =
  | 'session.created'
  | 'session.updated'
  | 'session.completed'
  | 'stream.completed'
  | 'governance.completed'
  | 'report.ready'
  | 'architecture.validation.requested'
  | 'architecture.annotation.requested';

export const EXTENSION_HOOK_NAMES = Object.freeze([
  'session.created',
  'session.updated',
  'session.completed',
  'stream.completed',
  'governance.completed',
  'report.ready',
  'architecture.validation.requested',
  'architecture.annotation.requested',
] as const satisfies readonly ExtensionHookName[]);

export type ExtensionHook = Readonly<{
  hookId: string;
  hookName: ExtensionHookName;
  requiredCapabilities: readonly ExtensionCapability[];
  requiredPermissions: readonly ExtensionPermission[];
  enabled: boolean;
  metadata: ExtensionMetadata;
}>;

export const isExtensionHookName = (value: unknown): value is ExtensionHookName =>
  typeof value === 'string' && EXTENSION_HOOK_NAMES.includes(value as ExtensionHookName);
