import { REPORT_SCHEMA_VERSION, REPORT_SECTION_ORDER, isReportSectionId } from '../reports/index.js';
import { ExecutionReportExportError } from './export-errors.js';
import { normalizeExecutionReportLineBreaks } from './export-format.js';
import type { ExecutionReportSnapshot } from '../reports/index.js';
import type { ExecutionReportExportContext, ExecutionReportExportFormat, ExecutionReportExportValidationIssue, ExecutionReportExportValidationResult, ExecutionReportExportWarning, ResolvedExecutionReportExportPolicy } from './export.types.js';

const ANSI_PATTERN = /\u001B(?:\[[0-?]*[ -/]*[@-~]|\][^\u0007]*(?:\u0007|\u001B\\))/u;
const CONTROL_PATTERN = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/u;
const FORBIDDEN_CONTENT = /api[_-]?key|access[_-]?token|refresh[_-]?token|authorization|bearer[_-]?token|password|secret|cookie|setCookie|rawPrompt|systemPrompt|developerPrompt|rawProviderResponse|requestBody|responseBody|chainOfThought|reasoningTrace|providerSdkObject|mutableBuilderState/iu;
const RAW_HTML = /<\/?(?:script|iframe|object|embed|style|link|meta|html|body|svg|math)\b/iu;
const UNSAFE_LINK = /\]\(\s*(?:javascript|data):/iu;

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === 'object' && value !== null;

const hasString = (record: Readonly<Record<string, unknown>>, key: string): boolean =>
  typeof record[key] === 'string' && (record[key] as string).length > 0;

const hasRecord = (record: Readonly<Record<string, unknown>>, key: string): boolean =>
  isRecord(record[key]);

const hasArray = (record: Readonly<Record<string, unknown>>, key: string): boolean =>
  Array.isArray(record[key]);

const lineCount = (content: string): number => content.length === 0 ? 0 : content.split(/\r\n|\n/u).length;

const lineSeparatorsValid = (content: string, context: ExecutionReportExportContext): boolean => {
  if (content.length === 0) return true;
  if (context.lineSeparator === '\n') return !content.includes('\r');
  const normalized = normalizeExecutionReportLineBreaks(content, '\r\n');
  return normalized === content;
};

const sectionOrderValid = (sections: readonly unknown[]): boolean => {
  const ids = sections.flatMap((section) => isRecord(section) && typeof section.id === 'string' ? [section.id] : []);
  const expected = REPORT_SECTION_ORDER.filter((sectionId) => ids.includes(sectionId));
  return ids.length === sections.length && ids.every((id, index) => id === expected[index]);
};

const hasIdentity = (content: string, report: ExecutionReportSnapshot): boolean =>
  content.includes(report.reportId) && content.includes(report.executionId)
  || content.replace(/\\/gu, '').includes(report.reportId) && content.replace(/\\/gu, '').includes(report.executionId);

export function assertExecutionReportExportInput(report: unknown): asserts report is ExecutionReportSnapshot {
  if (!isRecord(report)) {
    throw new ExecutionReportExportError({ code: 'EXPORT_REPORT_REQUIRED', message: 'Execution report export requires a report object.' });
  }
  if (!hasString(report, 'schemaVersion') || !hasString(report, 'reportVersion') || !hasString(report, 'reportId') || !hasString(report, 'executionId') || !hasString(report, 'title') || !hasString(report, 'createdAt') || !hasRecord(report, 'summary') || !hasArray(report, 'sections') || !hasRecord(report, 'sourceSummary') || !hasArray(report, 'warnings') || !hasRecord(report, 'validation') || !hasRecord(report, 'metadata')) {
    throw new ExecutionReportExportError({ code: 'EXPORT_INPUT_INVALID', message: 'Execution report export requires an ExecutionReportSnapshot.' });
  }
  const sections = report.sections;
  if (!Array.isArray(sections)) {
    throw new ExecutionReportExportError({ code: 'EXPORT_INPUT_INVALID', message: 'Execution report export requires report sections.' });
  }
  for (const section of sections) {
    if (!isRecord(section) || typeof section.id !== 'string' || !isReportSectionId(section.id) || !hasString(section, 'title') || typeof section.order !== 'number' || !hasRecord(section, 'data') || !hasArray(section, 'warnings') || !hasArray(section, 'sourceReferences') || !hasRecord(section, 'metadata')) {
      throw new ExecutionReportExportError({ code: 'EXPORT_INPUT_INVALID', message: 'Execution report export requires valid report sections.' });
    }
  }
}

export const createExecutionReportExportValidation = (details: {
  readonly errors?: readonly ExecutionReportExportValidationIssue[];
  readonly warnings?: readonly ExecutionReportExportWarning[];
  readonly formatValid?: boolean;
  readonly reportValid?: boolean;
  readonly policyValid?: boolean;
  readonly contentValid?: boolean;
  readonly serializationValid?: boolean;
  readonly lineSeparatorsValid?: boolean;
  readonly limitsValid?: boolean;
  readonly sanitizationValid?: boolean;
  readonly contentLength?: number;
  readonly lineCount?: number;
  readonly truncated?: boolean;
  readonly sanitized?: boolean;
  readonly checkedSections?: readonly typeof REPORT_SECTION_ORDER[number][];
  readonly exportedSections?: readonly typeof REPORT_SECTION_ORDER[number][];
  readonly omittedSections?: readonly typeof REPORT_SECTION_ORDER[number][];
  readonly serializationSafe?: boolean;
}): ExecutionReportExportValidationResult => {
  const errors = Object.freeze([...(details.errors ?? [])]);
  return Object.freeze({
    valid: errors.length === 0
      && (details.formatValid ?? true)
      && (details.reportValid ?? true)
      && (details.policyValid ?? true)
      && (details.contentValid ?? true)
      && (details.serializationValid ?? true)
      && (details.lineSeparatorsValid ?? true)
      && (details.limitsValid ?? true)
      && (details.sanitizationValid ?? true),
    formatValid: details.formatValid ?? true,
    reportValid: details.reportValid ?? true,
    policyValid: details.policyValid ?? true,
    contentValid: details.contentValid ?? true,
    serializationValid: details.serializationValid ?? true,
    lineSeparatorsValid: details.lineSeparatorsValid ?? true,
    limitsValid: details.limitsValid ?? true,
    sanitizationValid: details.sanitizationValid ?? true,
    errors,
    warnings: Object.freeze([...(details.warnings ?? [])]),
    contentLength: details.contentLength ?? 0,
    lineCount: details.lineCount ?? 0,
    truncated: details.truncated ?? false,
    sanitized: details.sanitized ?? false,
    checkedSections: Object.freeze([...(details.checkedSections ?? [])]),
    exportedSections: Object.freeze([...(details.exportedSections ?? [])]),
    omittedSections: Object.freeze([...(details.omittedSections ?? [])]),
    serializationSafe: details.serializationSafe ?? (details.serializationValid ?? true),
  });
};

export const validateExecutionReportBeforeExport = (report: ExecutionReportSnapshot, policy: ResolvedExecutionReportExportPolicy): ExecutionReportExportValidationResult => {
  assertExecutionReportExportInput(report);
  const errors: ExecutionReportExportValidationIssue[] = [];
  if (report.schemaVersion !== REPORT_SCHEMA_VERSION) {
    errors.push({ code: 'EXPORT_REPORT_INVALID', message: 'Execution report schema version is unsupported for export.', format: policy.format, reportId: report.reportId, executionId: report.executionId });
  }
  if (!report.validation.valid && !policy.allowInvalidReport) {
    errors.push({ code: 'EXPORT_REPORT_INVALID', message: 'Execution report validation failed and export policy rejects invalid reports.', format: policy.format, reportId: report.reportId, executionId: report.executionId });
  }
  if (report.status === 'partial' && !policy.allowPartialReport) {
    errors.push({ code: 'EXPORT_REPORT_INVALID', message: 'Execution report is partial and export policy rejects partial reports.', format: policy.format, reportId: report.reportId, executionId: report.executionId });
  }
  if (policy.includeSections.length === 0) {
    errors.push({ code: 'EXPORT_SECTION_SELECTION_EMPTY', message: 'Export policy selected no report sections.', format: policy.format, reportId: report.reportId, executionId: report.executionId });
  }
  return createExecutionReportExportValidation({
    errors,
    formatValid: true,
    reportValid: errors.length === 0,
    policyValid: policy.includeSections.length > 0,
    checkedSections: report.sections.map((section) => section.id),
    exportedSections: policy.includeSections,
    omittedSections: report.sections.filter((section) => !policy.includeSections.includes(section.id)).map((section) => section.id),
  });
};

export const validateExportedContent = (details: {
  readonly content: string;
  readonly format: ExecutionReportExportFormat;
  readonly report: ExecutionReportSnapshot;
  readonly policy: ResolvedExecutionReportExportPolicy;
  readonly context: ExecutionReportExportContext;
  readonly warnings: readonly ExecutionReportExportWarning[];
  readonly exportedSections: readonly typeof REPORT_SECTION_ORDER[number][];
  readonly omittedSections: readonly typeof REPORT_SECTION_ORDER[number][];
  readonly truncated: boolean;
  readonly sanitized: boolean;
}): ExecutionReportExportValidationResult => {
  const errors: ExecutionReportExportValidationIssue[] = [];
  const contentLength = details.content.length;
  const lines = lineCount(details.content);
  const separatorValid = lineSeparatorsValid(details.content, details.context);
  const limitsValid = contentLength <= details.policy.maximumContentLength;
  if (contentLength === 0) {
    errors.push({ code: 'EXPORT_CONTENT_EMPTY', message: 'Export content must not be empty.', format: details.format, reportId: details.report.reportId, executionId: details.report.executionId });
  }
  if (!hasIdentity(details.content, details.report)) {
    errors.push({ code: 'EXPORT_VALIDATION_FAILED', message: 'Export content must include report identity.', format: details.format, reportId: details.report.reportId, executionId: details.report.executionId });
  }
  if (!separatorValid) {
    errors.push({ code: 'EXPORT_LINE_SEPARATOR_INVALID', message: 'Export content uses unsupported or mixed line separators.', format: details.format, reportId: details.report.reportId, executionId: details.report.executionId });
  }
  if (!limitsValid) {
    errors.push({ code: 'EXPORT_CONTENT_LIMIT_EXCEEDED', message: 'Export content exceeds maximumContentLength.', format: details.format, reportId: details.report.reportId, executionId: details.report.executionId });
  }
  if (ANSI_PATTERN.test(details.content) || CONTROL_PATTERN.test(details.content)) {
    errors.push({ code: 'EXPORT_VALIDATION_FAILED', message: 'Export content contains unsafe control characters.', format: details.format, reportId: details.report.reportId, executionId: details.report.executionId });
  }
  if (FORBIDDEN_CONTENT.test(details.content)) {
    errors.push({ code: 'EXPORT_VALIDATION_FAILED', message: 'Export content contains forbidden secret-like content.', format: details.format, reportId: details.report.reportId, executionId: details.report.executionId });
  }
  if (details.format === 'json') {
    try {
      const parsed = JSON.parse(details.content) as unknown;
      if (!isRecord(parsed) || parsed.exportSchemaVersion === undefined || parsed.exporterVersion === undefined || parsed.format !== 'json' || parsed.reportId !== details.report.reportId || parsed.executionId !== details.report.executionId || !hasRecord(parsed, 'report') || !hasRecord(parsed, 'exportMetadata') || !hasArray(parsed, 'warnings') || !hasRecord(parsed, 'validation')) {
        errors.push({ code: 'EXPORT_JSON_INVALID', message: 'JSON export root shape is invalid.', format: details.format, reportId: details.report.reportId, executionId: details.report.executionId });
      }
      if (isRecord(parsed) && hasRecord(parsed, 'report')) {
        const projectedReport = parsed.report;
        if (isRecord(projectedReport) && Array.isArray(projectedReport.sections) && !sectionOrderValid(projectedReport.sections)) {
          errors.push({ code: 'EXPORT_JSON_INVALID', message: 'JSON export sections must follow canonical report order.', format: details.format, reportId: details.report.reportId, executionId: details.report.executionId });
        }
      }
    } catch {
      errors.push({ code: 'EXPORT_JSON_INVALID', message: 'JSON export content must be parseable JSON.', format: details.format, reportId: details.report.reportId, executionId: details.report.executionId });
    }
  }
  if (details.format === 'markdown') {
    if (RAW_HTML.test(details.content) || UNSAFE_LINK.test(details.content) || (details.content.match(/```/gu)?.length ?? 0) % 2 !== 0) {
      errors.push({ code: 'EXPORT_MARKDOWN_INVALID', message: 'Markdown export contains unsafe syntax.', format: details.format, reportId: details.report.reportId, executionId: details.report.executionId });
    }
    if (!/^#{1,3} /u.test(details.content)) {
      errors.push({ code: 'EXPORT_MARKDOWN_INVALID', message: 'Markdown export must start with a bounded heading.', format: details.format, reportId: details.report.reportId, executionId: details.report.executionId });
    }
  }
  if (details.format === 'text' && /[#|`<>]/u.test(details.content.slice(0, Math.min(details.content.length, 256))) && !details.content.startsWith('EXECUTION REPORT')) {
    errors.push({ code: 'EXPORT_TEXT_INVALID', message: 'Plain-text export must not rely on Markdown document syntax.', format: details.format, reportId: details.report.reportId, executionId: details.report.executionId });
  }
  if (details.context.newlineAtEnd && !details.content.endsWith(details.context.lineSeparator)) {
    errors.push({ code: 'EXPORT_VALIDATION_FAILED', message: 'Export content must end with the configured line separator.', format: details.format, reportId: details.report.reportId, executionId: details.report.executionId });
  }
  return createExecutionReportExportValidation({
    errors,
    warnings: details.warnings,
    formatValid: true,
    reportValid: details.report.validation.valid || details.policy.allowInvalidReport,
    policyValid: details.policy.includeSections.length > 0,
    contentValid: errors.length === 0,
    serializationValid: !errors.some((error) => error.code === 'EXPORT_JSON_INVALID'),
    lineSeparatorsValid: separatorValid,
    limitsValid,
    sanitizationValid: !errors.some((error) => error.message.includes('secret')),
    contentLength,
    lineCount: lines,
    truncated: details.truncated,
    sanitized: details.sanitized,
    checkedSections: details.report.sections.map((section) => section.id),
    exportedSections: details.exportedSections,
    omittedSections: details.omittedSections,
    serializationSafe: !errors.some((error) => error.code === 'EXPORT_JSON_INVALID'),
  });
};
