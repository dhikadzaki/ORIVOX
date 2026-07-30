import { deepFreeze } from '../../../core/deep-freeze.js';
import { getExecutionReportExportFormatDetails, sanitizeExecutionReportExportText } from './export-format.js';
import { createEmptyExportValidation, createExecutionReportExportDocument, createExecutionReportExportMetadata, formatAvailability, formatBoolean, formatDuration, formatOutcome, formatSeverity, formatStatus, normalizeDisplayLineBreaks, projectExecutionReportForExport, sortDiagnosticsForDisplay, sortRecommendationsForDisplay } from './export-projection.js';
import { createExecutionReportExportWarning } from './export-warnings.js';
import type { ExecutionReportSnapshot } from '../reports/index.js';
import type { ExecutionReportExportContext, ExecutionReportExportJsonObject, ExecutionReportExportJsonValue, ExecutionReportExportWarning, ExecutionReportExporter, ExecutionReportExporterResult, ResolvedExecutionReportExportPolicy } from './export.types.js';

const isJsonObject = (value: ExecutionReportExportJsonValue | undefined): value is ExecutionReportExportJsonObject =>
  value !== undefined && value !== null && typeof value === 'object' && !Array.isArray(value);

const jsonArray = (value: ExecutionReportExportJsonValue | undefined): readonly ExecutionReportExportJsonValue[] =>
  Array.isArray(value) ? value : Object.freeze([]);

const stringField = (object: ExecutionReportExportJsonObject, key: string): string =>
  typeof object[key] === 'string' ? object[key] : '';

const numberField = (object: ExecutionReportExportJsonObject, key: string): number | undefined =>
  typeof object[key] === 'number' ? object[key] : undefined;

const scalar = (value: ExecutionReportExportJsonValue | undefined): string => {
  if (value === undefined || value === null) return 'Unknown';
  if (typeof value === 'boolean') return formatBoolean(value);
  if (typeof value === 'number') return String(value);
  if (typeof value === 'string') return value;
  return JSON.stringify(value);
};

const clean = (value: unknown): string => normalizeDisplayLineBreaks(sanitizeExecutionReportExportText(value));

const title = (value: string): string => clean(value).toLocaleUpperCase('en-US');

const appendHeading = (lines: string[], value: string): void => {
  const rendered = title(value);
  lines.push('', rendered, '-'.repeat(Math.max(3, Math.min(80, rendered.length))));
};

const wrapLine = (line: string, policy: ResolvedExecutionReportExportPolicy, continuationIndent = '  '): readonly string[] => {
  if (line.length <= policy.maximumLineLength) return Object.freeze([line]);
  const lines: string[] = [];
  let remaining = line;
  while (remaining.length > policy.maximumLineLength && lines.length < policy.maximumWrappedLinesPerValue) {
    const searchStart = Math.max(1, policy.maximumLineLength - 24);
    const splitAt = remaining.lastIndexOf(' ', policy.maximumLineLength) >= searchStart ? remaining.lastIndexOf(' ', policy.maximumLineLength) : policy.maximumLineLength;
    lines.push(remaining.slice(0, splitAt).trimEnd());
    remaining = `${continuationIndent}${remaining.slice(splitAt).trimStart()}`;
  }
  if (remaining.length > policy.maximumLineLength) {
    lines.push(`${remaining.slice(0, Math.max(0, policy.maximumLineLength - 15))}[truncated]`);
  } else {
    lines.push(remaining);
  }
  return Object.freeze(lines);
};

const appendLine = (lines: string[], line: string, report: ExecutionReportSnapshot, policy: ResolvedExecutionReportExportPolicy, warnings: ExecutionReportExportWarning[]): void => {
  const wrapped = wrapLine(clean(line), policy);
  if (wrapped.length > 1 || wrapped[0] !== clean(line)) {
    warnings.push(createExecutionReportExportWarning({
      code: wrapped.some((item) => item.endsWith('[truncated]')) ? 'EXPORT_CONTENT_TRUNCATED' : 'EXPORT_LINE_WRAPPED',
      source: 'text-exporter',
      format: policy.format,
      reportId: report.reportId,
      executionId: report.executionId,
      message: 'Plain-text line was wrapped or truncated according to maximumLineLength.',
      originalCount: clean(line).length,
      retainedCount: wrapped.join('').length,
    }));
  }
  lines.push(...wrapped);
};

const appendKeyValue = (lines: string[], label: string, value: unknown, report: ExecutionReportSnapshot, policy: ResolvedExecutionReportExportPolicy, warnings: ExecutionReportExportWarning[], indent = ''): void => {
  appendLine(lines, `${indent}${label}: ${clean(value)}`, report, policy, warnings);
};

const appendObjectValues = (lines: string[], object: ExecutionReportExportJsonObject, report: ExecutionReportSnapshot, policy: ResolvedExecutionReportExportPolicy, warnings: ExecutionReportExportWarning[], indent = '  '): void => {
  for (const [key, value] of Object.entries(object).filter(([, item]) => item === null || typeof item === 'string' || typeof item === 'number' || typeof item === 'boolean').slice(0, policy.maximumTableRows)) {
    appendKeyValue(lines, key, scalar(value), report, policy, warnings, indent);
  }
};

const renderTimeline = (lines: string[], data: ExecutionReportExportJsonObject, report: ExecutionReportSnapshot, policy: ResolvedExecutionReportExportPolicy, warnings: ExecutionReportExportWarning[]): void => {
  const entries = jsonArray(data.orderedEntries).filter(isJsonObject);
  for (const entry of entries) {
    appendLine(lines, `- ${numberField(entry, 'sequence') ?? '?'} ${stringField(entry, 'type')} ${stringField(entry, 'stage') || 'not-applicable'} ${formatStatus(entry.status)} ${stringField(entry, 'reasonCode') || ''}`, report, policy, warnings);
  }
};

const renderStages = (lines: string[], data: ExecutionReportExportJsonObject, report: ExecutionReportSnapshot, policy: ResolvedExecutionReportExportPolicy, warnings: ExecutionReportExportWarning[]): void => {
  const stages = jsonArray(data.stageReports).filter(isJsonObject);
  for (const stage of stages) {
    appendLine(lines, `- ${stringField(stage, 'stageId')}#${numberField(stage, 'occurrence') ?? '?'} ${formatStatus(stage.status)} duration=${formatDuration(stage.durationMs)} warnings=${numberField(stage, 'warningCount') ?? 0} diagnostics=${numberField(stage, 'diagnosticsCount') ?? 0}`, report, policy, warnings);
  }
};

const renderDiagnostics = (lines: string[], data: ExecutionReportExportJsonObject, report: ExecutionReportSnapshot, policy: ResolvedExecutionReportExportPolicy, warnings: ExecutionReportExportWarning[]): void => {
  const findings = sortDiagnosticsForDisplay(jsonArray(data.findings)).filter(isJsonObject);
  for (const finding of findings) {
    appendLine(lines, `- ${formatSeverity(finding.severity)} ${stringField(finding, 'title') || 'Untitled diagnostic'}`, report, policy, warnings);
    appendKeyValue(lines, 'Category', stringField(finding, 'category') || 'Unknown', report, policy, warnings, '  ');
    appendKeyValue(lines, 'Rule ID', stringField(finding, 'ruleId') || 'Unknown', report, policy, warnings, '  ');
    if (stringField(finding, 'summary').length > 0) appendKeyValue(lines, 'Summary', stringField(finding, 'summary'), report, policy, warnings, '  ');
    if (stringField(finding, 'stageId').length > 0) appendKeyValue(lines, 'Stage', stringField(finding, 'stageId'), report, policy, warnings, '  ');
    for (const evidence of jsonArray(finding.evidence).filter(isJsonObject).slice(0, policy.maximumEvidenceEntries)) {
      appendLine(lines, `  - Evidence ${stringField(evidence, 'label') || 'value'}: ${scalar(evidence.value)}`, report, policy, warnings);
    }
  }
};

const renderRecommendations = (lines: string[], data: ExecutionReportExportJsonObject, report: ExecutionReportSnapshot, policy: ResolvedExecutionReportExportPolicy, warnings: ExecutionReportExportWarning[]): void => {
  const recommendations = sortRecommendationsForDisplay(jsonArray(data.recommendations)).filter(isJsonObject);
  for (const recommendation of recommendations) {
    appendLine(lines, `- ${stringField(recommendation, 'priority') || 'unknown'} ${stringField(recommendation, 'title') || stringField(recommendation, 'code')}`, report, policy, warnings);
    if (stringField(recommendation, 'description').length > 0) appendKeyValue(lines, 'Description', stringField(recommendation, 'description'), report, policy, warnings, '  ');
  }
};

const renderWarnings = (lines: string[], data: ExecutionReportExportJsonObject, report: ExecutionReportSnapshot, policy: ResolvedExecutionReportExportPolicy, warnings: ExecutionReportExportWarning[]): void => {
  for (const warning of jsonArray(data.warnings).filter(isJsonObject)) {
    appendLine(lines, `- ${stringField(warning, 'code')} ${stringField(warning, 'source')}: ${stringField(warning, 'message')}`, report, policy, warnings);
  }
};

const renderSectionData = (lines: string[], section: ExecutionReportExportJsonObject, report: ExecutionReportSnapshot, policy: ResolvedExecutionReportExportPolicy, warnings: ExecutionReportExportWarning[]): void => {
  if (!isJsonObject(section.data)) return;
  const data = section.data;
  if (section.id === 'timeline') renderTimeline(lines, data, report, policy, warnings);
  else if (section.id === 'stages') renderStages(lines, data, report, policy, warnings);
  else if (section.id === 'diagnostics') renderDiagnostics(lines, data, report, policy, warnings);
  else if (section.id === 'recommendations') renderRecommendations(lines, data, report, policy, warnings);
  else if (section.id === 'warnings') renderWarnings(lines, data, report, policy, warnings);
  else appendObjectValues(lines, data, report, policy, warnings);
};

export class TextExecutionReportExporter implements ExecutionReportExporter {
  readonly format = 'text' as const;

  export(report: ExecutionReportSnapshot, policy: ResolvedExecutionReportExportPolicy, context: ExecutionReportExportContext): ExecutionReportExporterResult {
    const projection = projectExecutionReportForExport(report, policy, context);
    const warnings: ExecutionReportExportWarning[] = [...projection.warnings];
    const metadata = createExecutionReportExportMetadata({ report, policy, context });
    const validation = createEmptyExportValidation({ warnings, exportedSections: projection.exportedSections, omittedSections: projection.omittedSections, truncated: projection.truncated, sanitized: projection.sanitized });
    const document = createExecutionReportExportDocument({ report, projectedReport: projection.report, metadata, policy, context, warnings, validation });
    const lines: string[] = ['EXECUTION REPORT', '================', ''];
    appendKeyValue(lines, 'Report ID', report.reportId, report, policy, warnings);
    appendKeyValue(lines, 'Execution ID', report.executionId, report, policy, warnings);
    appendKeyValue(lines, 'Status', formatStatus(report.status), report, policy, warnings);
    appendKeyValue(lines, 'Outcome', formatOutcome(report.outcome), report, policy, warnings);
    appendKeyValue(lines, 'Created At', report.createdAt, report, policy, warnings);
    const summary = projection.report.summary;
    if (isJsonObject(summary)) {
      appendHeading(lines, 'Overview');
      appendObjectValues(lines, summary, report, policy, warnings, '');
    }
    for (const section of jsonArray(projection.report.sections).filter(isJsonObject)) {
      appendHeading(lines, stringField(section, 'title') || stringField(section, 'id'));
      appendKeyValue(lines, 'ID', stringField(section, 'id'), report, policy, warnings);
      appendKeyValue(lines, 'Status', formatStatus(section.status), report, policy, warnings);
      appendKeyValue(lines, 'Availability', formatAvailability(section.availability), report, policy, warnings);
      appendKeyValue(lines, 'Available', typeof section.available === 'boolean' ? formatBoolean(section.available) : 'Unknown', report, policy, warnings);
      appendKeyValue(lines, 'Summary', stringField(section, 'summary'), report, policy, warnings);
      renderSectionData(lines, section, report, policy, warnings);
    }
    if (warnings.length > 0 && policy.includeExportWarnings) {
      appendHeading(lines, 'Export Warnings');
      for (const warning of [...warnings]) appendLine(lines, `- ${warning.code} ${warning.source}: ${warning.message}`, report, policy, warnings);
    }
    const content = `${lines.join(context.lineSeparator).trimEnd()}${context.newlineAtEnd ? context.lineSeparator : ''}`;
    const formatDetails = getExecutionReportExportFormatDetails(this.format);
    return deepFreeze({
      format: this.format,
      content,
      contentType: formatDetails.contentType,
      fileExtension: formatDetails.fileExtension,
      characterEncoding: formatDetails.characterEncoding,
      document,
      warnings: Object.freeze(warnings),
      exportedSections: projection.exportedSections,
      omittedSections: projection.omittedSections,
      truncated: projection.truncated || warnings.some((warning) => String(warning.code).includes('TRUNCATED')),
      sanitized: projection.sanitized,
    }) as ExecutionReportExporterResult;
  }
}

export const createTextExecutionReportExporter = (): ExecutionReportExporter => new TextExecutionReportExporter();
