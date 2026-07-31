import type { ExtensionAuditEvent, ExtensionCapability, ExtensionManifest, ExtensionPermission, ExtensionQueryResult, ExtensionResultEnvelope, ExtensionStatus, ExtensionWarning, ExtensionError } from '../models/index.js';
import type { ExtensionRegistryEntry } from '../registry/index.js';

export type ExtensionQueryApiSnapshot = Readonly<{
  manifests: readonly ExtensionManifest[];
  entries: readonly ExtensionRegistryEntry[];
  auditEvents: readonly ExtensionAuditEvent[];
  invocationResults: readonly ExtensionResultEnvelope[];
}>;

export type ExtensionQueryApi = Readonly<{
  getExtensionStatus(extensionId: string): ExtensionStatus | undefined;
  getExtensionManifest(extensionId: string): ExtensionManifest | undefined;
  getExtensionCapabilities(extensionId: string): readonly ExtensionCapability[];
  getExtensionPermissions(extensionId: string): readonly ExtensionPermission[];
  getExtensionHooks(extensionId: string): readonly string[];
  getRegisteredExtensions(): readonly ExtensionRegistryEntry[];
  getEnabledExtensions(): readonly ExtensionRegistryEntry[];
  getDisabledExtensions(): readonly ExtensionRegistryEntry[];
  getDeprecatedExtensions(): readonly ExtensionRegistryEntry[];
  getRejectedExtensions(): readonly ExtensionRegistryEntry[];
  getAuditEvents(): readonly ExtensionAuditEvent[];
  getInvocationResult(invocationId: string): ExtensionQueryResult<ExtensionResultEnvelope>;
  getWarnings(): readonly ExtensionWarning[];
  getErrors(): readonly ExtensionError[];
}>;

export const createExtensionQueryApi = (snapshot: ExtensionQueryApiSnapshot): ExtensionQueryApi => Object.freeze({
  getExtensionStatus: (extensionId): ExtensionStatus | undefined => snapshot.entries.find((entry) => entry.extensionId === extensionId)?.status,
  getExtensionManifest: (extensionId): ExtensionManifest | undefined => snapshot.manifests.find((manifest) => manifest.extensionId === extensionId),
  getExtensionCapabilities: (extensionId): readonly ExtensionCapability[] => Object.freeze(snapshot.entries.find((entry) => entry.extensionId === extensionId)?.capabilities ?? []),
  getExtensionPermissions: (extensionId): readonly ExtensionPermission[] => Object.freeze(snapshot.entries.find((entry) => entry.extensionId === extensionId)?.permissions ?? []),
  getExtensionHooks: (extensionId): readonly string[] => Object.freeze(snapshot.entries.find((entry) => entry.extensionId === extensionId)?.hooks ?? []),
  getRegisteredExtensions: (): readonly ExtensionRegistryEntry[] => Object.freeze(snapshot.entries.filter((entry) => entry.status === 'registered')),
  getEnabledExtensions: (): readonly ExtensionRegistryEntry[] => Object.freeze(snapshot.entries.filter((entry) => entry.status === 'enabled')),
  getDisabledExtensions: (): readonly ExtensionRegistryEntry[] => Object.freeze(snapshot.entries.filter((entry) => entry.status === 'disabled')),
  getDeprecatedExtensions: (): readonly ExtensionRegistryEntry[] => Object.freeze(snapshot.entries.filter((entry) => entry.status === 'deprecated')),
  getRejectedExtensions: (): readonly ExtensionRegistryEntry[] => Object.freeze(snapshot.entries.filter((entry) => entry.status === 'rejected')),
  getAuditEvents: (): readonly ExtensionAuditEvent[] => Object.freeze([...snapshot.auditEvents]),
  getInvocationResult: (invocationId): ExtensionQueryResult<ExtensionResultEnvelope> => {
    const value = snapshot.invocationResults.find((item) => item.invocationId === invocationId);
    return Object.freeze({ found: value !== undefined, ...(value === undefined ? {} : { value }), warnings: Object.freeze([]), errors: Object.freeze([]), metadata: Object.freeze({ invocationId }) });
  },
  getWarnings: (): readonly ExtensionWarning[] => Object.freeze(snapshot.invocationResults.flatMap((item) => item.warnings)),
  getErrors: (): readonly ExtensionError[] => Object.freeze(snapshot.invocationResults.flatMap((item) => item.errors)),
});
