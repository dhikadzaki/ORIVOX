import type { ExtensionCapability } from './extension-capability.js';
import type { ExtensionHook } from './extension-hook.js';
import type { ExtensionMetadata } from './extension-metadata.js';
import type { ExtensionPermission } from './extension-permission.js';
import type { ExtensionStatus } from './extension-status.js';
import type { ExtensionType } from './extension-type.js';

export type ExtensionManifest = Readonly<{
  schemaVersion: string;
  extensionId: string;
  name: string;
  version: string;
  type: ExtensionType;
  status: ExtensionStatus;
  description: string;
  capabilities: readonly ExtensionCapability[];
  permissions: readonly ExtensionPermission[];
  hooks: readonly ExtensionHook[];
  metadata: ExtensionMetadata;
}>;
