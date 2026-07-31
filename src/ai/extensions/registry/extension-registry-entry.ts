import type { ExtensionCapability, ExtensionHookName, ExtensionMetadata, ExtensionPermission, ExtensionStatus, ExtensionType } from '../models/index.js';

export type ExtensionRegistryEntry = Readonly<{
  registryEntryId: string;
  extensionId: string;
  name: string;
  version: string;
  type: ExtensionType;
  status: ExtensionStatus;
  capabilities: readonly ExtensionCapability[];
  permissions: readonly ExtensionPermission[];
  hooks: readonly ExtensionHookName[];
  safeDescription: string;
  metadata: ExtensionMetadata;
}>;
