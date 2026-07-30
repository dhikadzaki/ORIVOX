import type { ExtensionMetadata } from './extension-metadata.js';

export type ExtensionWarning = Readonly<{
  code: string;
  category: string;
  message: string;
  safe: true;
  metadata: ExtensionMetadata;
}>;

export const createExtensionWarning = (code: string, category: string, message: string, metadata: ExtensionMetadata = Object.freeze({})): ExtensionWarning => Object.freeze({
  code,
  category,
  message,
  safe: true,
  metadata: Object.freeze({ ...metadata }),
});
