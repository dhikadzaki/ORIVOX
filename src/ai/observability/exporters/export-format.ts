import { ExecutionReportExportError } from './export-errors.js';
import type { ExecutionReportExportFormat, ExecutionReportExportFormatDetails, ExecutionReportExportLineSeparator } from './export.types.js';

export const EXECUTION_REPORT_EXPORT_SCHEMA_VERSION = '1.0';
export const EXECUTION_REPORT_EXPORT_VERSION = '1.0';

export const EXECUTION_REPORT_EXPORT_FORMATS: readonly ExecutionReportExportFormat[] = Object.freeze(['json', 'markdown', 'text']);

export const EXECUTION_REPORT_EXPORT_FORMAT_DETAILS: Readonly<Record<ExecutionReportExportFormat, ExecutionReportExportFormatDetails>> = Object.freeze({
  json: Object.freeze({ format: 'json', contentType: 'application/json', mediaType: 'application/json', fileExtension: 'json', characterEncoding: 'utf-8' }),
  markdown: Object.freeze({ format: 'markdown', contentType: 'text/markdown', mediaType: 'text/markdown', fileExtension: 'md', characterEncoding: 'utf-8' }),
  text: Object.freeze({ format: 'text', contentType: 'text/plain', mediaType: 'text/plain', fileExtension: 'txt', characterEncoding: 'utf-8' }),
});

const FORMAT_ALIASES: Readonly<Record<string, ExecutionReportExportFormat>> = Object.freeze({
  json: 'json',
  markdown: 'markdown',
  md: 'markdown',
  text: 'text',
  txt: 'text',
  plain: 'text',
  plaintext: 'text',
});

const PATH_LIKE = /[\\/]|\.\.|\.[A-Za-z0-9]+$/u;
const MIME_LIKE = /^[a-z]+\/[a-z0-9.+-]+$/iu;
const ANSI_PATTERN = /\u001B(?:\[[0-?]*[ -/]*[@-~]|\][^\u0007]*(?:\u0007|\u001B\\))/gu;
const UNSAFE_CONTROLS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/gu;

export const sanitizeExecutionReportExportText = (value: unknown): string =>
  String(value).replace(ANSI_PATTERN, '').replace(UNSAFE_CONTROLS, '');

export const normalizeExecutionReportLineBreaks = (value: string, lineSeparator: ExecutionReportExportLineSeparator): string =>
  sanitizeExecutionReportExportText(value).replace(/\r\n|\r|\n/gu, lineSeparator);

export const isExecutionReportExportFormat = (value: unknown): value is ExecutionReportExportFormat =>
  typeof value === 'string' && (EXECUTION_REPORT_EXPORT_FORMATS as readonly string[]).includes(value);

export const normalizeExecutionReportExportFormat = (format: unknown): { readonly format: ExecutionReportExportFormat; readonly aliasUsed: boolean; readonly input: string } => {
  if (format === undefined || format === null) {
    throw new ExecutionReportExportError({ code: 'EXPORT_FORMAT_REQUIRED', message: 'Execution report export format is required.' });
  }
  if (typeof format !== 'string') {
    throw new ExecutionReportExportError({ code: 'EXPORT_FORMAT_UNSUPPORTED', message: 'Execution report export format must be a string.' });
  }
  const input = format.trim();
  if (input.length === 0) {
    throw new ExecutionReportExportError({ code: 'EXPORT_FORMAT_REQUIRED', message: 'Execution report export format must not be empty.' });
  }
  if (PATH_LIKE.test(input) || MIME_LIKE.test(input)) {
    throw new ExecutionReportExportError({ code: 'EXPORT_FORMAT_UNSUPPORTED', message: 'Execution report export format must be a canonical format, not a filename, path, extension, or MIME type.' });
  }
  const normalized = input.toLocaleLowerCase('en-US');
  const resolved = FORMAT_ALIASES[normalized];
  if (resolved === undefined) {
    throw new ExecutionReportExportError({ code: 'EXPORT_FORMAT_UNSUPPORTED', message: 'Execution report export format must be json, markdown, or text.' });
  }
  return Object.freeze({ format: resolved, aliasUsed: resolved !== normalized, input });
};

export const resolveExecutionReportExportFormat = (format: unknown = 'json'): ExecutionReportExportFormat =>
  normalizeExecutionReportExportFormat(format).format;

export const getExecutionReportExportFormatDetails = (format: ExecutionReportExportFormat): ExecutionReportExportFormatDetails =>
  EXECUTION_REPORT_EXPORT_FORMAT_DETAILS[format];

export const assertExecutionReportLineSeparator: (lineSeparator: unknown) => asserts lineSeparator is ExecutionReportExportLineSeparator = (lineSeparator) => {
  if (lineSeparator !== '\n' && lineSeparator !== '\r\n') {
    throw new ExecutionReportExportError({ code: 'EXPORT_CONFIGURATION_ERROR', message: 'lineSeparator must be LF or CRLF.' });
  }
};
