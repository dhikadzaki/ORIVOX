import type { ExecutionReportExportWarning, ExecutionReportExportWarningCode } from './export.types.js';

export const createExecutionReportExportWarning = (details: ExecutionReportExportWarning): ExecutionReportExportWarning => Object.freeze({
  code: details.code,
  source: details.source,
  format: details.format,
  message: details.message,
  ...(details.reportId === undefined ? {} : { reportId: details.reportId }),
  ...(details.executionId === undefined ? {} : { executionId: details.executionId }),
  ...(details.sectionId === undefined ? {} : { sectionId: details.sectionId }),
  ...(details.originalCount === undefined ? {} : { originalCount: details.originalCount }),
  ...(details.retainedCount === undefined ? {} : { retainedCount: details.retainedCount }),
  ...(details.metadata === undefined ? {} : { metadata: Object.freeze({ ...details.metadata }) }),
});

export const createExportLimitWarning = (details: Omit<ExecutionReportExportWarning, 'message'> & { readonly message?: string; readonly code: ExecutionReportExportWarningCode }): ExecutionReportExportWarning => createExecutionReportExportWarning({
  ...details,
  message: details.message ?? `${details.code} limit was applied during export.`,
});

export const deduplicateExecutionReportExportWarnings = (warnings: readonly ExecutionReportExportWarning[]): readonly ExecutionReportExportWarning[] => {
  const seen = new Set<string>();
  const deduplicated: ExecutionReportExportWarning[] = [];
  for (const warning of warnings) {
    const key = [warning.code, warning.source, warning.format, warning.reportId ?? '', warning.executionId ?? '', warning.sectionId ?? '', warning.message].join('|');
    if (seen.has(key)) continue;
    seen.add(key);
    deduplicated.push(warning);
  }
  return Object.freeze(deduplicated);
};

export const wasExportTruncated = (warnings: readonly ExecutionReportExportWarning[]): boolean =>
  warnings.some((warning) => String(warning.code).includes('TRUNCATED'));

export const wasExportSanitized = (warnings: readonly ExecutionReportExportWarning[]): boolean =>
  warnings.some((warning) => warning.code === 'EXPORT_VALUE_SANITIZED' || warning.code === 'EXPORT_UNSAFE_VALUE_REMOVED');
