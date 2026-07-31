import { deepFreeze } from '../../../core/deep-freeze.js';
import { getExecutionReportExportFormatDetails } from './export-format.js';
import { createEmptyExportValidation, createExecutionReportExportDocument, createExecutionReportExportMetadata, formatAvailability, formatBoolean, formatDuration, formatOutcome, formatSeverity, formatStatus, formatTimestamp, normalizeDisplayLineBreaks, projectExecutionReportForExport, sortDiagnosticsForDisplay, sortRecommendationsForDisplay } from './export-projection.js';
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

const escapeMarkdown = (value: unknown): string => normalizeDisplayLineBreaks(String(value))
  .replace(/\\/gu, '\\\\')
  .replace(/`/gu, '\\`')
  .replace(/\*/gu, '\\*')
  .replace(/_/gu, '\\_')
  .replace(/#/gu, '\\#')
  .replace(/\[/gu, '\\[')
  .replace(/\]/gu, '\\]')
  .replace(/\(/gu, '\\(')
  .replace(/\)/gu, '\\)')
  .replace(/</gu, '&lt;')
  .replace(/>/gu, '&gt;')
  .replace(/\|/gu, '\\|')
  .replace(/^-/u, '\\-')
  .replace(/^(\d+)\./u, '$1\\.');

const scalar = (value: ExecutionReportExportJsonValue | undefined): string => {
  if (value === undefined || value === null) return 'Unknown';
  if (typeof value === 'boolean') return formatBoolean(value);
  if (typeof value === 'number') return String(value);
  if (typeof value === 'string') return value;
  return JSON.stringify(value);
};

const tableCell = (value: ExecutionReportExportJsonValue | string | number | boolean | undefined, policy: ResolvedExecutionReportExportPolicy): string => {
  const rendered = escapeMarkdown(scalar(value as ExecutionReportExportJsonValue | undefined));
  return rendered.length > policy.maximumCellLength ? `${rendered.slice(0, Math.max(0, policy.maximumCellLength - 15))}[truncated]` : rendered;
};

const heading = (level: number, value: unknown, policy: ResolvedExecutionReportExportPolicy): string => {
  const title = escapeMarkdown(String(value)).slice(0, policy.maximumCellLength);
  return `${'#'.repeat(level)} ${title}`;
};

const appendTable = (lines: string[], headers: readonly string[], rows: readonly (readonly (ExecutionReportExportJsonValue | string | number | boolean | undefined)[])[], policy: ResolvedExecutionReportExportPolicy): void => {
  lines.push(`| ${headers.map((header) => escapeMarkdown(header)).join(' | ')} |`);
  lines.push(`| ${headers.map(() => '---').join(' | ')} |`);
  for (const row of rows.slice(0, policy.maximumTableRows)) {
    lines.push(`| ${row.map((value) => tableCell(value, policy)).join(' | ')} |`);
  }
};

const objectRows = (object: ExecutionReportExportJsonObject, policy: ResolvedExecutionReportExportPolicy): readonly (readonly string[])[] => Object.entries(object)
  .filter(([, value]) => value === null || typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean')
  .slice(0, policy.maximumTableRows)
  .map(([key, value]) => [key, scalar(value)] as const);

const addSectionStatus = (lines: string[], section: ExecutionReportExportJsonObject, policy: ResolvedExecutionReportExportPolicy): void => {
  appendTable(lines, ['Field', 'Value'], [
    ['ID', stringField(section, 'id')],
    ['Status', formatStatus(section.status)],
    ['Availability', formatAvailability(section.availability)],
    ['Available', typeof section.available === 'boolean' ? formatBoolean(section.available) : 'Unknown'],
    ['Summary', stringField(section, 'summary')],
  ], policy);
};

const renderTimeline = (lines: string[], data: ExecutionReportExportJsonObject, policy: ResolvedExecutionReportExportPolicy): void => {
  const entries = jsonArray(data.orderedEntries).filter(isJsonObject);
  if (entries.length === 0) return;
  lines.push('', '### Timeline Entries');
  appendTable(lines, ['Sequence', 'Type', 'Stage', 'Status', 'Started At', 'Completed At', 'Reason'], entries.map((entry) => [
    numberField(entry, 'sequence') ?? 'Unknown',
    stringField(entry, 'type'),
    stringField(entry, 'stage') || 'Not applicable',
    formatStatus(entry.status),
    formatTimestamp(entry.startedAt),
    formatTimestamp(entry.completedAt),
    stringField(entry, 'reasonCode') || 'Not applicable',
  ]), policy);
};

const renderStages = (lines: string[], data: ExecutionReportExportJsonObject, policy: ResolvedExecutionReportExportPolicy): void => {
  const stages = jsonArray(data.stageReports).filter(isJsonObject);
  if (stages.length === 0) return;
  lines.push('', '### Stage Occurrences');
  appendTable(lines, ['Stage', 'Occurrence', 'Status', 'Duration', 'Warnings', 'Diagnostics', 'Fallback'], stages.map((stage) => [
    stringField(stage, 'stageId'),
    numberField(stage, 'occurrence') ?? 'Unknown',
    formatStatus(stage.status),
    formatDuration(stage.durationMs),
    numberField(stage, 'warningCount') ?? 0,
    numberField(stage, 'diagnosticsCount') ?? 0,
    typeof stage.fallbackRelated === 'boolean' ? formatBoolean(stage.fallbackRelated) : 'Unknown',
  ]), policy);
};

const renderDiagnostics = (lines: string[], data: ExecutionReportExportJsonObject, policy: ResolvedExecutionReportExportPolicy): void => {
  const findings = sortDiagnosticsForDisplay(jsonArray(data.findings)).filter(isJsonObject);
  if (findings.length === 0) return;
  lines.push('', '### Diagnostic Findings');
  for (const finding of findings) {
    lines.push('', `- ${escapeMarkdown(formatSeverity(finding.severity))}: ${escapeMarkdown(stringField(finding, 'title') || 'Untitled diagnostic')}`);
    lines.push(`  - Category: ${escapeMarkdown(stringField(finding, 'category') || 'Unknown')}`);
    lines.push(`  - Rule ID: ${escapeMarkdown(stringField(finding, 'ruleId') || 'Unknown')}`);
    if (stringField(finding, 'summary').length > 0) lines.push(`  - Summary: ${escapeMarkdown(stringField(finding, 'summary'))}`);
    if (stringField(finding, 'stageId').length > 0) lines.push(`  - Stage: ${escapeMarkdown(stringField(finding, 'stageId'))}`);
    const evidence = jsonArray(finding.evidence).filter(isJsonObject);
    if (evidence.length > 0) {
      lines.push('  - Evidence:');
      for (const item of evidence.slice(0, policy.maximumEvidenceEntries)) lines.push(`    - ${escapeMarkdown(stringField(item, 'label') || 'value')}: ${escapeMarkdown(scalar(item.value))}`);
    }
  }
};

const renderRecommendations = (lines: string[], data: ExecutionReportExportJsonObject): void => {
  const recommendations = sortRecommendationsForDisplay(jsonArray(data.recommendations)).filter(isJsonObject);
  if (recommendations.length === 0) return;
  lines.push('', '### Recommendation Items');
  for (const recommendation of recommendations) {
    lines.push('', `- ${escapeMarkdown(stringField(recommendation, 'priority') || 'unknown')}: ${escapeMarkdown(stringField(recommendation, 'title') || stringField(recommendation, 'code'))}`);
    if (stringField(recommendation, 'description').length > 0) lines.push(`  - Description: ${escapeMarkdown(stringField(recommendation, 'description'))}`);
    lines.push(`  - Category: ${escapeMarkdown(stringField(recommendation, 'category') || 'Unknown')}`);
  }
};

const renderWarnings = (lines: string[], data: ExecutionReportExportJsonObject, policy: ResolvedExecutionReportExportPolicy): void => {
  const warnings = jsonArray(data.warnings).filter(isJsonObject);
  if (warnings.length === 0) return;
  appendTable(lines, ['Code', 'Source', 'Section', 'Message'], warnings.map((warning) => [
    stringField(warning, 'code'),
    stringField(warning, 'source'),
    stringField(warning, 'sectionId') || 'Not applicable',
    stringField(warning, 'message'),
  ]), policy);
};

const renderSectionData = (lines: string[], section: ExecutionReportExportJsonObject, policy: ResolvedExecutionReportExportPolicy): void => {
  if (!isJsonObject(section.data)) return;
  const data = section.data;
  if (section.id === 'timeline') renderTimeline(lines, data, policy);
  else if (section.id === 'stages') renderStages(lines, data, policy);
  else if (section.id === 'diagnostics') renderDiagnostics(lines, data, policy);
  else if (section.id === 'recommendations') renderRecommendations(lines, data);
  else if (section.id === 'warnings') renderWarnings(lines, data, policy);
  else {
    const rows = objectRows(data, policy);
    if (rows.length > 0) {
      lines.push('', '### Values');
      appendTable(lines, ['Field', 'Value'], rows, policy);
    }
  }
};

const enforceLineLimits = (lines: readonly string[], report: ExecutionReportSnapshot, policy: ResolvedExecutionReportExportPolicy, warnings: ExecutionReportExportWarning[]): readonly string[] => Object.freeze(lines.map((line) => {
  if (line.length <= policy.maximumLineLength) return line;
  warnings.push(createExecutionReportExportWarning({
    code: 'EXPORT_CONTENT_TRUNCATED',
    source: 'markdown-exporter',
    format: policy.format,
    reportId: report.reportId,
    executionId: report.executionId,
    message: 'Markdown line exceeded maximumLineLength and was truncated.',
    originalCount: line.length,
    retainedCount: policy.maximumLineLength,
  }));
  return `${line.slice(0, Math.max(0, policy.maximumLineLength - 15))}[truncated]`;
}));

export class MarkdownExecutionReportExporter implements ExecutionReportExporter {
  readonly format = 'markdown' as const;

  export(report: ExecutionReportSnapshot, policy: ResolvedExecutionReportExportPolicy, context: ExecutionReportExportContext): ExecutionReportExporterResult {
    const projection = projectExecutionReportForExport(report, policy, context);
    const warnings: ExecutionReportExportWarning[] = [...projection.warnings];
    const metadata = createExecutionReportExportMetadata({ report, policy, context });
    const validation = createEmptyExportValidation({ warnings, exportedSections: projection.exportedSections, omittedSections: projection.omittedSections, truncated: projection.truncated, sanitized: projection.sanitized });
    const document = createExecutionReportExportDocument({ report, projectedReport: projection.report, metadata, policy, context, warnings, validation });
    const sectionLevel = Math.min(policy.markdownHeadingLevel + 1, 6);
    const lines: string[] = [
      heading(policy.markdownHeadingLevel, projection.report.title ?? 'Execution Report', policy),
      '',
    ];
    appendTable(lines, ['Field', 'Value'], [
      ['Report ID', report.reportId],
      ['Execution ID', report.executionId],
      ['Status', formatStatus(report.status)],
      ['Outcome', formatOutcome(report.outcome)],
      ['Created At', report.createdAt],
      ['Format', this.format],
    ], policy);
    const summary = projection.report.summary;
    if (isJsonObject(summary)) {
      lines.push('', heading(sectionLevel, 'Overview', policy));
      appendTable(lines, ['Field', 'Value'], objectRows(summary, policy), policy);
    }
    for (const section of jsonArray(projection.report.sections).filter(isJsonObject)) {
      lines.push('', heading(sectionLevel, stringField(section, 'title') || stringField(section, 'id'), policy));
      addSectionStatus(lines, section, policy);
      renderSectionData(lines, section, policy);
    }
    if (warnings.length > 0 && policy.includeExportWarnings) {
      lines.push('', heading(sectionLevel, 'Export Warnings', policy));
      appendTable(lines, ['Code', 'Source', 'Message'], warnings.map((warning) => [warning.code, warning.source, warning.message]), policy);
    }
    const bounded = enforceLineLimits(lines, report, policy, warnings);
    const content = `${bounded.join(context.lineSeparator).trimEnd()}${context.newlineAtEnd ? context.lineSeparator : ''}`;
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

export const createMarkdownExecutionReportExporter = (): ExecutionReportExporter => new MarkdownExecutionReportExporter();
