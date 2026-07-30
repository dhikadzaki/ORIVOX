import { wasExportSanitized, wasExportTruncated } from './export-warnings.js';
import type { ExecutionReportExportContentType, ExecutionReportExportDocument, ExecutionReportExportEncoding, ExecutionReportExportFormat, ExecutionReportExportMetadata, ExecutionReportExportQuery, ExecutionReportExportResult, ExecutionReportExportValidationResult, ExecutionReportExportWarning } from './export.types.js';
import type { ExecutionReportSectionId } from '../reports/index.js';

export const getExecutionReportExportFormat = (result: ExecutionReportExportResult): ExecutionReportExportFormat => result.format;

export const getExecutionReportExportContent = (result: ExecutionReportExportResult): string => result.content;

export const getExecutionReportExportContentType = (result: ExecutionReportExportResult): ExecutionReportExportContentType => result.contentType;

export const getExecutionReportExportEncoding = (result: ExecutionReportExportResult): ExecutionReportExportEncoding => result.characterEncoding;

export const getExecutionReportExportReportId = (result: ExecutionReportExportResult): string => result.reportId;

export const getExecutionReportExportExecutionId = (result: ExecutionReportExportResult): string => result.executionId;

export const getExecutionReportExportWarnings = (result: ExecutionReportExportResult): readonly ExecutionReportExportWarning[] => result.warnings;

export const getExecutionReportExportValidation = (result: ExecutionReportExportResult): ExecutionReportExportValidationResult => result.validation;

export const getExecutionReportExportMetadata = (result: ExecutionReportExportResult): ExecutionReportExportMetadata => result.metadata;

export const getExecutionReportExportContentLength = (result: ExecutionReportExportResult): number => result.contentLength;

export const getExecutionReportExportLineCount = (result: ExecutionReportExportResult): number => result.lineCount;

export const getExecutionReportExportDocument = (result: ExecutionReportExportResult): ExecutionReportExportDocument => result.document;

export const getExecutionReportExportedSections = (result: ExecutionReportExportResult): readonly ExecutionReportSectionId[] => result.exportedSections;

export const getExecutionReportExportOmittedSections = (result: ExecutionReportExportResult): readonly ExecutionReportSectionId[] => result.omittedSections;

export const hasExecutionReportExportWarnings = (result: ExecutionReportExportResult): boolean => result.warnings.length > 0;

export const isExecutionReportExportValid = (result: ExecutionReportExportResult): boolean => result.validation.valid;

export const isExecutionReportJsonExport = (result: ExecutionReportExportResult): boolean => result.format === 'json';

export const isExecutionReportMarkdownExport = (result: ExecutionReportExportResult): boolean => result.format === 'markdown';

export const isExecutionReportTextExport = (result: ExecutionReportExportResult): boolean => result.format === 'text';

export const wasExecutionReportExportTruncated = (result: ExecutionReportExportResult): boolean => result.validation.truncated || wasExportTruncated(result.warnings);

export const wasExecutionReportExportSanitized = (result: ExecutionReportExportResult): boolean => result.validation.sanitized || wasExportSanitized(result.warnings);

export const executionReportExportQuery: ExecutionReportExportQuery = Object.freeze({
  getFormat: getExecutionReportExportFormat,
  getContent: getExecutionReportExportContent,
  getContentType: getExecutionReportExportContentType,
  getEncoding: getExecutionReportExportEncoding,
  getReportId: getExecutionReportExportReportId,
  getExecutionId: getExecutionReportExportExecutionId,
  getWarnings: getExecutionReportExportWarnings,
  getValidation: getExecutionReportExportValidation,
  getMetadata: getExecutionReportExportMetadata,
  getContentLength: getExecutionReportExportContentLength,
  getLineCount: getExecutionReportExportLineCount,
  getDocument: getExecutionReportExportDocument,
  getExportedSections: getExecutionReportExportedSections,
  getOmittedSections: getExecutionReportExportOmittedSections,
  hasWarnings: hasExecutionReportExportWarnings,
  isValid: isExecutionReportExportValid,
  isJson: isExecutionReportJsonExport,
  isMarkdown: isExecutionReportMarkdownExport,
  isText: isExecutionReportTextExport,
  wasTruncated: wasExecutionReportExportTruncated,
  wasSanitized: wasExecutionReportExportSanitized,
});
