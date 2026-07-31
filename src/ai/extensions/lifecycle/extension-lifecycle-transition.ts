import type { ExtensionMetadata, ExtensionStatus } from '../models/index.js';

export type ExtensionLifecycleTransition = Readonly<{
  extensionId: string;
  from: ExtensionStatus;
  to: ExtensionStatus;
  allowed: boolean;
  safeSummary: string;
  metadata: ExtensionMetadata;
}>;

export const createExtensionLifecycleTransition = (details: Omit<ExtensionLifecycleTransition, 'allowed'>): ExtensionLifecycleTransition => Object.freeze({
  ...details,
  allowed: true,
  metadata: Object.freeze({ ...details.metadata }),
});
