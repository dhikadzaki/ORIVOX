import { EXTENSION_SCHEMA_VERSION, createExtensionMetadata, type ExtensionContext, type ExtensionMetadata } from '../models/index.js';

export type ExtensionContextSanitizerInput = Readonly<Partial<Omit<ExtensionContext, 'schemaVersion' | 'metadata'>> & {
  metadata?: ExtensionMetadata;
}>;

const safeText = (value: string | undefined): string | undefined => {
  if (value === undefined) return undefined;
  const trimmed = value.trim();
  return trimmed.length === 0 ? undefined : trimmed;
};

export const sanitizeExtensionContext = (input: ExtensionContextSanitizerInput): ExtensionContext => Object.freeze({
  schemaVersion: EXTENSION_SCHEMA_VERSION,
  extensionId: input.extensionId ?? 'extension.unknown.unknown',
  hookName: input.hookName ?? 'session.updated',
  ...(safeText(input.sessionId) === undefined ? {} : { sessionId: safeText(input.sessionId) }),
  ...(safeText(input.executionId) === undefined ? {} : { executionId: safeText(input.executionId) }),
  ...(safeText(input.streamId) === undefined ? {} : { streamId: safeText(input.streamId) }),
  ...(safeText(input.governanceId) === undefined ? {} : { governanceId: safeText(input.governanceId) }),
  ...(safeText(input.reportId) === undefined ? {} : { reportId: safeText(input.reportId) }),
  ...(safeText(input.safeSessionSummary) === undefined ? {} : { safeSessionSummary: safeText(input.safeSessionSummary) }),
  ...(safeText(input.safeStreamSummary) === undefined ? {} : { safeStreamSummary: safeText(input.safeStreamSummary) }),
  ...(safeText(input.safeGovernanceSummary) === undefined ? {} : { safeGovernanceSummary: safeText(input.safeGovernanceSummary) }),
  ...(safeText(input.safeReportSummary) === undefined ? {} : { safeReportSummary: safeText(input.safeReportSummary) }),
  ...(safeText(input.safeObservabilitySummary) === undefined ? {} : { safeObservabilitySummary: safeText(input.safeObservabilitySummary) }),
  metadata: createExtensionMetadata(input.metadata),
});
