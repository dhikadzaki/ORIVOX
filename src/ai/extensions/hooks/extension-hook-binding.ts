import type { ExtensionCapability, ExtensionHookName, ExtensionMetadata, ExtensionPermission } from '../models/index.js';

export type ExtensionHookBinding = Readonly<{
  hookId: string;
  extensionId: string;
  hookName: ExtensionHookName;
  requiredCapabilities: readonly ExtensionCapability[];
  requiredPermissions: readonly ExtensionPermission[];
  enabled: boolean;
  metadata: ExtensionMetadata;
}>;
