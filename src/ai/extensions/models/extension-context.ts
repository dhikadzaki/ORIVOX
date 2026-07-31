import type { ExtensionMetadata } from './extension-metadata.js';
import type { ExtensionHookName } from './extension-hook.js';

export const EXTENSION_SCHEMA_VERSION = '1.0';

export type ExtensionContext = Readonly<{
  schemaVersion: typeof EXTENSION_SCHEMA_VERSION;
  extensionId: string;
  hookName: ExtensionHookName;
  sessionId?: string;
  executionId?: string;
  streamId?: string;
  governanceId?: string;
  reportId?: string;
  safeSessionSummary?: string;
  safeStreamSummary?: string;
  safeGovernanceSummary?: string;
  safeReportSummary?: string;
  safeObservabilitySummary?: string;
  metadata: ExtensionMetadata;
}>;
