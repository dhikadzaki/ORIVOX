import type { ExtensionMetadata } from './extension-metadata.js';

export type ExtensionError = Readonly<{
  code: string;
  category: string;
  message: string;
  recoverable: boolean;
  safe: true;
  metadata: ExtensionMetadata;
}>;

export const createExtensionError = (code: string, category: string, message: string, metadata: ExtensionMetadata = Object.freeze({})): ExtensionError => Object.freeze({
  code,
  category,
  message,
  recoverable: true,
  safe: true,
  metadata: Object.freeze({ ...metadata }),
});
