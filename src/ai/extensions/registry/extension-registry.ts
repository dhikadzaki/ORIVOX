import { createExtensionMetadata, type ExtensionManifest, type ExtensionMetadata } from '../models/index.js';
import type { ExtensionRegistryEntry } from './extension-registry-entry.js';
import { DEFAULT_EXTENSION_REGISTRY_POLICY, type ExtensionRegistryPolicy } from './extension-registry-policy.js';

export type ExtensionRegistry = Readonly<{
  entries: readonly ExtensionRegistryEntry[];
  metadata: ExtensionMetadata;
}>;

export const registryEntryFromManifest = (manifest: ExtensionManifest): ExtensionRegistryEntry => Object.freeze({
  registryEntryId: `registry.${manifest.extensionId}`,
  extensionId: manifest.extensionId,
  name: manifest.name,
  version: manifest.version,
  type: manifest.type,
  status: manifest.status,
  capabilities: Object.freeze([...manifest.capabilities]),
  permissions: Object.freeze([...manifest.permissions]),
  hooks: Object.freeze(manifest.hooks.map((hook) => hook.hookName).sort((left, right) => left.localeCompare(right))),
  safeDescription: manifest.description,
  metadata: createExtensionMetadata(manifest.metadata),
});

export const createExtensionRegistry = (
  entries: readonly ExtensionRegistryEntry[] = [],
  metadata: ExtensionMetadata = Object.freeze({}),
  policy: ExtensionRegistryPolicy = DEFAULT_EXTENSION_REGISTRY_POLICY,
): ExtensionRegistry => {
  const filtered = entries.filter((entry) => {
    if (entry.status === 'disabled') return policy.includeDisabled;
    if (entry.status === 'deprecated') return policy.includeDeprecated;
    if (entry.status === 'rejected') return policy.includeRejected;
    return true;
  });
  return Object.freeze({
    entries: Object.freeze(filtered.sort((left, right) => left.extensionId.localeCompare(right.extensionId)).slice(0, policy.maxEntries)),
    metadata: createExtensionMetadata(metadata),
  });
};
