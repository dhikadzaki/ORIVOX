export type ExtensionMetadataValue = string | number | boolean;

export type ExtensionMetadata = Readonly<Record<string, ExtensionMetadataValue>>;

export const EMPTY_EXTENSION_METADATA: ExtensionMetadata = Object.freeze({});

export const isExtensionMetadataValue = (value: unknown): value is ExtensionMetadataValue => {
  if (typeof value === 'string' || typeof value === 'boolean') return true;
  return typeof value === 'number' && Number.isFinite(value);
};

export const isExtensionMetadata = (value: unknown): value is ExtensionMetadata => {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  return Object.entries(value as Readonly<Record<string, unknown>>).every(([key, nested]) =>
    key.trim().length > 0 && isExtensionMetadataValue(nested)
  );
};

export const createExtensionMetadata = (metadata: ExtensionMetadata = EMPTY_EXTENSION_METADATA): ExtensionMetadata =>
  Object.freeze({ ...metadata });
