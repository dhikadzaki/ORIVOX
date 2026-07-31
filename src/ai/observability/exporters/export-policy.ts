import { REPORT_SECTION_ORDER, isReportSectionId } from '../reports/index.js';
import { ExecutionReportExportError } from './export-errors.js';
import { assertExecutionReportLineSeparator, resolveExecutionReportExportFormat } from './export-format.js';
import type { ExecutionReportExportFormat, ExecutionReportExportLineSeparator, ExecutionReportExportPolicy, ExecutionReportExportTruncationBehavior, ResolvedExecutionReportExportPolicy } from './export.types.js';

export const DEFAULT_EXECUTION_REPORT_EXPORT_POLICY: ResolvedExecutionReportExportPolicy = Object.freeze({
  format: 'json',
  includeSections: REPORT_SECTION_ORDER,
  excludeSections: Object.freeze([]),
  includeOverview: true,
  includeLifecycle: true,
  includeTimeline: true,
  includeStages: true,
  includeMetrics: true,
  includeProvider: true,
  includeTokens: true,
  includeSafety: true,
  includeConfidence: true,
  includeRetries: true,
  includeFallback: true,
  includeDiagnostics: true,
  includeRecommendations: true,
  includeWarnings: true,
  includeValidation: true,
  includeMetadata: true,
  includeUnavailableSections: true,
  includeEmptySections: true,
  includeDiagnosticEvidence: true,
  includeSourceSummary: true,
  includeSectionData: true,
  includeExportWarnings: true,
  allowPartialReport: true,
  allowInvalidReport: true,
  prettyPrint: true,
  indentation: 2,
  lineSeparator: '\n',
  newlineAtEnd: true,
  maximumContentLength: 1_000_000,
  maximumLineLength: 160,
  maximumSections: REPORT_SECTION_ORDER.length,
  maximumTimelineEntries: 256,
  maximumStageEntries: 64,
  maximumDiagnostics: 128,
  maximumRecommendations: 64,
  maximumWarnings: 128,
  maximumEvidenceEntries: 8,
  maximumMetadataEntries: 32,
  maximumStringLength: 1_000,
  maximumDepth: 8,
  maximumTableRows: 128,
  maximumCellLength: 240,
  maximumWrappedLinesPerValue: 8,
  truncationBehavior: 'truncate-with-warning',
  markdownHeadingLevel: 1,
  freezeOutput: true,
});

const TRUNCATION_BEHAVIORS: readonly ExecutionReportExportTruncationBehavior[] = Object.freeze(['reject', 'truncate-with-warning', 'omit-optional-with-warning']);
const POLICY_KEYS = new Set([
  'format',
  'includeSections',
  'excludeSections',
  'includeOverview',
  'includeLifecycle',
  'includeTimeline',
  'includeStages',
  'includeMetrics',
  'includeProvider',
  'includeTokens',
  'includeSafety',
  'includeConfidence',
  'includeRetries',
  'includeFallback',
  'includeDiagnostics',
  'includeRecommendations',
  'includeWarnings',
  'includeValidation',
  'includeMetadata',
  'includeUnavailableSections',
  'includeEmptySections',
  'includeDiagnosticEvidence',
  'includeSourceSummary',
  'includeSectionData',
  'includeExportWarnings',
  'allowPartialReport',
  'allowInvalidReport',
  'prettyPrint',
  'prettyJson',
  'indentation',
  'lineSeparator',
  'newlineAtEnd',
  'maximumContentLength',
  'maximumLineLength',
  'maximumSections',
  'maximumTimelineEntries',
  'maximumStageEntries',
  'maximumStageReports',
  'maximumDiagnostics',
  'maximumRecommendations',
  'maximumWarnings',
  'maximumEvidenceEntries',
  'maximumMetadataEntries',
  'maximumStringLength',
  'maximumDepth',
  'maximumTableRows',
  'maximumCellLength',
  'maximumWrappedLinesPerValue',
  'truncationBehavior',
  'markdownHeadingLevel',
  'freezeOutput',
]);

const SECTION_FLAG: Readonly<Record<typeof REPORT_SECTION_ORDER[number], keyof Pick<ResolvedExecutionReportExportPolicy, 'includeOverview' | 'includeLifecycle' | 'includeTimeline' | 'includeStages' | 'includeMetrics' | 'includeProvider' | 'includeTokens' | 'includeSafety' | 'includeConfidence' | 'includeRetries' | 'includeFallback' | 'includeDiagnostics' | 'includeRecommendations' | 'includeWarnings' | 'includeValidation' | 'includeMetadata'>>> = Object.freeze({
  overview: 'includeOverview',
  lifecycle: 'includeLifecycle',
  timeline: 'includeTimeline',
  stages: 'includeStages',
  metrics: 'includeMetrics',
  provider: 'includeProvider',
  tokens: 'includeTokens',
  safety: 'includeSafety',
  confidence: 'includeConfidence',
  retries: 'includeRetries',
  fallback: 'includeFallback',
  diagnostics: 'includeDiagnostics',
  recommendations: 'includeRecommendations',
  warnings: 'includeWarnings',
  validation: 'includeValidation',
  metadata: 'includeMetadata',
});

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === 'object' && value !== null;

const assertKnownKeys = (input: Readonly<Record<string, unknown>>): void => {
  for (const key of Object.keys(input)) {
    if (!POLICY_KEYS.has(key)) {
      throw new ExecutionReportExportError({ code: 'EXPORT_POLICY_INVALID', message: `Export policy contains unsupported field '${key}'.` });
    }
  }
};

const assertBoolean: (value: unknown, name: string) => asserts value is boolean = (value, name) => {
  if (typeof value !== 'boolean') {
    throw new ExecutionReportExportError({ code: 'EXPORT_CONFIGURATION_ERROR', message: `${name} must be a boolean.` });
  }
};

const assertPositiveInteger = (value: unknown, name: string, max: number): void => {
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0 || value > max) {
    throw new ExecutionReportExportError({ code: 'EXPORT_CONFIGURATION_ERROR', message: `${name} must be an integer between 1 and ${max}.` });
  }
};

const assertNonNegativeInteger = (value: unknown, name: string, max: number): void => {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > max) {
    throw new ExecutionReportExportError({ code: 'EXPORT_CONFIGURATION_ERROR', message: `${name} must be an integer between 0 and ${max}.` });
  }
};

const assertHeadingLevel: (value: unknown) => asserts value is 1 | 2 | 3 = (value) => {
  if (value !== 1 && value !== 2 && value !== 3) {
    throw new ExecutionReportExportError({ code: 'EXPORT_CONFIGURATION_ERROR', message: 'markdownHeadingLevel must be 1, 2, or 3.' });
  }
};

const sectionArray = (value: unknown, name: string) => {
  if (!Array.isArray(value)) {
    throw new ExecutionReportExportError({ code: 'EXPORT_CONFIGURATION_ERROR', message: `${name} must be an array of report section IDs.` });
  }
  for (const sectionId of value) {
    if (!isReportSectionId(sectionId)) {
      throw new ExecutionReportExportError({ code: 'EXPORT_POLICY_INVALID', message: `${name} contains an unknown report section.` });
    }
  }
  const requested = new Set(value);
  return Object.freeze(REPORT_SECTION_ORDER.filter((sectionId) => requested.has(sectionId)));
};

const bool = (input: Partial<ExecutionReportExportPolicy>, key: keyof ExecutionReportExportPolicy, fallback: boolean): boolean => {
  const value = input[key] ?? fallback;
  assertBoolean(value, String(key));
  return value;
};

const sectionFlag = (input: Partial<ExecutionReportExportPolicy>, sectionId: typeof REPORT_SECTION_ORDER[number], defaultValue: boolean): boolean =>
  bool(input, SECTION_FLAG[sectionId] as keyof ExecutionReportExportPolicy, defaultValue);

const selectedSectionsFromFlags = (policy: Omit<ResolvedExecutionReportExportPolicy, 'includeSections' | 'excludeSections'>, includeSections: readonly typeof REPORT_SECTION_ORDER[number][], excludeSections: readonly typeof REPORT_SECTION_ORDER[number][]) =>
  Object.freeze(REPORT_SECTION_ORDER.filter((sectionId) => includeSections.includes(sectionId) && !excludeSections.includes(sectionId) && policy[SECTION_FLAG[sectionId]]));

const assertTruncationBehavior: (value: unknown) => asserts value is ExecutionReportExportTruncationBehavior = (value) => {
  if (typeof value !== 'string' || !TRUNCATION_BEHAVIORS.includes(value as ExecutionReportExportTruncationBehavior)) {
    throw new ExecutionReportExportError({ code: 'EXPORT_CONFIGURATION_ERROR', message: 'truncationBehavior must be reject, truncate-with-warning, or omit-optional-with-warning.' });
  }
};

export const resolveExecutionReportExportPolicy = (
  input: Partial<ExecutionReportExportPolicy> = {},
  formatInput?: ExecutionReportExportFormat | string
): ResolvedExecutionReportExportPolicy => {
  if (!isRecord(input)) {
    throw new ExecutionReportExportError({ code: 'EXPORT_POLICY_INVALID', message: 'Export policy must be an object.' });
  }
  assertKnownKeys(input);
  const format = resolveExecutionReportExportFormat(formatInput ?? input.format ?? DEFAULT_EXECUTION_REPORT_EXPORT_POLICY.format);
  const includeSections = sectionArray(input.includeSections ?? DEFAULT_EXECUTION_REPORT_EXPORT_POLICY.includeSections, 'includeSections');
  const excludeSections = sectionArray(input.excludeSections ?? DEFAULT_EXECUTION_REPORT_EXPORT_POLICY.excludeSections, 'excludeSections');
  const indentation = input.indentation ?? DEFAULT_EXECUTION_REPORT_EXPORT_POLICY.indentation;
  const lineSeparator = input.lineSeparator ?? DEFAULT_EXECUTION_REPORT_EXPORT_POLICY.lineSeparator;
  const newlineAtEnd = input.newlineAtEnd ?? DEFAULT_EXECUTION_REPORT_EXPORT_POLICY.newlineAtEnd;
  const truncationBehavior = input.truncationBehavior ?? DEFAULT_EXECUTION_REPORT_EXPORT_POLICY.truncationBehavior;
  const markdownHeadingLevel = input.markdownHeadingLevel ?? DEFAULT_EXECUTION_REPORT_EXPORT_POLICY.markdownHeadingLevel;
  assertNonNegativeInteger(indentation, 'indentation', 8);
  assertExecutionReportLineSeparator(lineSeparator);
  assertBoolean(newlineAtEnd, 'newlineAtEnd');
  assertTruncationBehavior(truncationBehavior);
  assertHeadingLevel(markdownHeadingLevel);
  const sectionFlagDefaults = {
    includeOverview: sectionFlag(input, 'overview', DEFAULT_EXECUTION_REPORT_EXPORT_POLICY.includeOverview),
    includeLifecycle: sectionFlag(input, 'lifecycle', DEFAULT_EXECUTION_REPORT_EXPORT_POLICY.includeLifecycle),
    includeTimeline: sectionFlag(input, 'timeline', DEFAULT_EXECUTION_REPORT_EXPORT_POLICY.includeTimeline),
    includeStages: sectionFlag(input, 'stages', DEFAULT_EXECUTION_REPORT_EXPORT_POLICY.includeStages),
    includeMetrics: sectionFlag(input, 'metrics', DEFAULT_EXECUTION_REPORT_EXPORT_POLICY.includeMetrics),
    includeProvider: sectionFlag(input, 'provider', DEFAULT_EXECUTION_REPORT_EXPORT_POLICY.includeProvider),
    includeTokens: sectionFlag(input, 'tokens', DEFAULT_EXECUTION_REPORT_EXPORT_POLICY.includeTokens),
    includeSafety: sectionFlag(input, 'safety', DEFAULT_EXECUTION_REPORT_EXPORT_POLICY.includeSafety),
    includeConfidence: sectionFlag(input, 'confidence', DEFAULT_EXECUTION_REPORT_EXPORT_POLICY.includeConfidence),
    includeRetries: sectionFlag(input, 'retries', DEFAULT_EXECUTION_REPORT_EXPORT_POLICY.includeRetries),
    includeFallback: sectionFlag(input, 'fallback', DEFAULT_EXECUTION_REPORT_EXPORT_POLICY.includeFallback),
    includeDiagnostics: sectionFlag(input, 'diagnostics', DEFAULT_EXECUTION_REPORT_EXPORT_POLICY.includeDiagnostics),
    includeRecommendations: sectionFlag(input, 'recommendations', DEFAULT_EXECUTION_REPORT_EXPORT_POLICY.includeRecommendations),
    includeWarnings: sectionFlag(input, 'warnings', DEFAULT_EXECUTION_REPORT_EXPORT_POLICY.includeWarnings),
    includeValidation: sectionFlag(input, 'validation', DEFAULT_EXECUTION_REPORT_EXPORT_POLICY.includeValidation),
    includeMetadata: sectionFlag(input, 'metadata', DEFAULT_EXECUTION_REPORT_EXPORT_POLICY.includeMetadata),
  };
  const partial: Omit<ResolvedExecutionReportExportPolicy, 'includeSections' | 'excludeSections'> = {
    format,
    ...sectionFlagDefaults,
    includeUnavailableSections: bool(input, 'includeUnavailableSections', DEFAULT_EXECUTION_REPORT_EXPORT_POLICY.includeUnavailableSections),
    includeEmptySections: bool(input, 'includeEmptySections', DEFAULT_EXECUTION_REPORT_EXPORT_POLICY.includeEmptySections),
    includeDiagnosticEvidence: bool(input, 'includeDiagnosticEvidence', DEFAULT_EXECUTION_REPORT_EXPORT_POLICY.includeDiagnosticEvidence),
    includeSourceSummary: bool(input, 'includeSourceSummary', DEFAULT_EXECUTION_REPORT_EXPORT_POLICY.includeSourceSummary),
    includeSectionData: bool(input, 'includeSectionData', DEFAULT_EXECUTION_REPORT_EXPORT_POLICY.includeSectionData),
    includeExportWarnings: bool(input, 'includeExportWarnings', DEFAULT_EXECUTION_REPORT_EXPORT_POLICY.includeExportWarnings),
    allowPartialReport: bool(input, 'allowPartialReport', DEFAULT_EXECUTION_REPORT_EXPORT_POLICY.allowPartialReport),
    allowInvalidReport: bool(input, 'allowInvalidReport', DEFAULT_EXECUTION_REPORT_EXPORT_POLICY.allowInvalidReport),
    prettyPrint: input.prettyPrint ?? input.prettyJson ?? DEFAULT_EXECUTION_REPORT_EXPORT_POLICY.prettyPrint,
    indentation,
    lineSeparator,
    newlineAtEnd,
    maximumContentLength: input.maximumContentLength ?? DEFAULT_EXECUTION_REPORT_EXPORT_POLICY.maximumContentLength,
    maximumLineLength: input.maximumLineLength ?? DEFAULT_EXECUTION_REPORT_EXPORT_POLICY.maximumLineLength,
    maximumSections: input.maximumSections ?? DEFAULT_EXECUTION_REPORT_EXPORT_POLICY.maximumSections,
    maximumTimelineEntries: input.maximumTimelineEntries ?? DEFAULT_EXECUTION_REPORT_EXPORT_POLICY.maximumTimelineEntries,
    maximumStageEntries: input.maximumStageEntries ?? input.maximumStageReports ?? DEFAULT_EXECUTION_REPORT_EXPORT_POLICY.maximumStageEntries,
    maximumDiagnostics: input.maximumDiagnostics ?? DEFAULT_EXECUTION_REPORT_EXPORT_POLICY.maximumDiagnostics,
    maximumRecommendations: input.maximumRecommendations ?? DEFAULT_EXECUTION_REPORT_EXPORT_POLICY.maximumRecommendations,
    maximumWarnings: input.maximumWarnings ?? DEFAULT_EXECUTION_REPORT_EXPORT_POLICY.maximumWarnings,
    maximumEvidenceEntries: input.maximumEvidenceEntries ?? DEFAULT_EXECUTION_REPORT_EXPORT_POLICY.maximumEvidenceEntries,
    maximumMetadataEntries: input.maximumMetadataEntries ?? DEFAULT_EXECUTION_REPORT_EXPORT_POLICY.maximumMetadataEntries,
    maximumStringLength: input.maximumStringLength ?? DEFAULT_EXECUTION_REPORT_EXPORT_POLICY.maximumStringLength,
    maximumDepth: input.maximumDepth ?? DEFAULT_EXECUTION_REPORT_EXPORT_POLICY.maximumDepth,
    maximumTableRows: input.maximumTableRows ?? DEFAULT_EXECUTION_REPORT_EXPORT_POLICY.maximumTableRows,
    maximumCellLength: input.maximumCellLength ?? DEFAULT_EXECUTION_REPORT_EXPORT_POLICY.maximumCellLength,
    maximumWrappedLinesPerValue: input.maximumWrappedLinesPerValue ?? DEFAULT_EXECUTION_REPORT_EXPORT_POLICY.maximumWrappedLinesPerValue,
    truncationBehavior,
    markdownHeadingLevel,
    freezeOutput: bool(input, 'freezeOutput', DEFAULT_EXECUTION_REPORT_EXPORT_POLICY.freezeOutput),
  };
  assertBoolean(partial.prettyPrint, 'prettyPrint');
  assertPositiveInteger(partial.maximumContentLength, 'maximumContentLength', 50_000_000);
  assertPositiveInteger(partial.maximumLineLength, 'maximumLineLength', 10_000);
  assertPositiveInteger(partial.maximumSections, 'maximumSections', REPORT_SECTION_ORDER.length);
  assertPositiveInteger(partial.maximumTimelineEntries, 'maximumTimelineEntries', 10_000);
  assertPositiveInteger(partial.maximumStageEntries, 'maximumStageEntries', 10_000);
  assertPositiveInteger(partial.maximumDiagnostics, 'maximumDiagnostics', 10_000);
  assertPositiveInteger(partial.maximumRecommendations, 'maximumRecommendations', 10_000);
  assertPositiveInteger(partial.maximumWarnings, 'maximumWarnings', 10_000);
  assertPositiveInteger(partial.maximumEvidenceEntries, 'maximumEvidenceEntries', 1_000);
  assertPositiveInteger(partial.maximumMetadataEntries, 'maximumMetadataEntries', 1_000);
  assertPositiveInteger(partial.maximumStringLength, 'maximumStringLength', 50_000);
  assertPositiveInteger(partial.maximumDepth, 'maximumDepth', 64);
  assertPositiveInteger(partial.maximumTableRows, 'maximumTableRows', 10_000);
  assertPositiveInteger(partial.maximumCellLength, 'maximumCellLength', 10_000);
  assertPositiveInteger(partial.maximumWrappedLinesPerValue, 'maximumWrappedLinesPerValue', 1_000);
  if (!partial.includeSectionData && !input.includeSectionData && input.includeDiagnosticEvidence === true) {
    throw new ExecutionReportExportError({ code: 'EXPORT_POLICY_INVALID', message: 'includeDiagnosticEvidence cannot be enabled when section data is disabled.' });
  }
  const selectedSections = selectedSectionsFromFlags(partial, includeSections, excludeSections);
  if (selectedSections.length === 0) {
    throw new ExecutionReportExportError({ code: 'EXPORT_POLICY_INVALID', message: 'Export policy must select at least one report section.' });
  }
  return Object.freeze({
    ...partial,
    includeSections: Object.freeze(selectedSections.slice(0, partial.maximumSections)),
    excludeSections,
  });
};

export const shouldExportReportSection = (policy: ResolvedExecutionReportExportPolicy, sectionId: string): boolean =>
  isReportSectionId(sectionId) && policy.includeSections.includes(sectionId) && !policy.excludeSections.includes(sectionId);

export const exportPolicyLineSeparator = (policy: ResolvedExecutionReportExportPolicy): ExecutionReportExportLineSeparator => policy.lineSeparator;
