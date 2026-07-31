export type ExtensionRegistryPolicy = Readonly<{
  duplicateExtension: 'reject' | 'replace';
  includeDisabled: boolean;
  includeDeprecated: boolean;
  includeRejected: boolean;
  maxEntries: number;
}>;

export const DEFAULT_EXTENSION_REGISTRY_POLICY: ExtensionRegistryPolicy = Object.freeze({
  duplicateExtension: 'reject',
  includeDisabled: true,
  includeDeprecated: true,
  includeRejected: true,
  maxEntries: 1000,
});
