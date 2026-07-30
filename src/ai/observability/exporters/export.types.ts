import type { ExecutionReportSectionId, ExecutionReportSnapshot, ReportSafeMetadata } from '../reports/index.js';
import type { ExecutionReportExportError } from './export-errors.js';

export type ExecutionReportExportFormat = 'json' | 'markdown' | 'text';
export type ExportFormat = ExecutionReportExportFormat;

export type ExecutionReportExportContentType = 'application/json' | 'text/markdown' | 'text/plain';
export type ExecutionReportExportMediaType = ExecutionReportExportContentType;
export type ExecutionReportExportEncoding = 'utf-8';
export type ExecutionReportExportLineSeparator = '\n' | '\r\n';
export type ExecutionReportExportTruncationBehavior = 'reject' | 'truncate-with-warning' | 'omit-optional-with-warning';
export type ExecutionReportExportExecutionId = ExecutionReportSnapshot['executionId'];

export interface ExecutionReportExportClock {
  now(): Date;
}

export interface ExecutionReportExportMetadataPolicy {
  readonly includeReportTags: boolean;
  readonly safeTags: readonly string[];
  readonly maximumTags: number;
}

export interface ExecutionReportExportContextInput {
  readonly clock?: ExecutionReportExportClock;
  readonly schemaVersion?: string;
  readonly exporterVersion?: string;
  readonly lineSeparator?: ExecutionReportExportLineSeparator;
  readonly indentation?: number;
  readonly maximumContentLength?: number;
  readonly maximumLineLength?: number;
  readonly locale?: string;
  readonly newlineAtEnd?: boolean;
  readonly metadataPolicy?: Partial<ExecutionReportExportMetadataPolicy>;
}

export interface ExecutionReportExportContext {
  readonly clock: ExecutionReportExportClock;
  readonly schemaVersion: string;
  readonly exporterVersion: string;
  readonly createdAt: string;
  readonly lineSeparator: ExecutionReportExportLineSeparator;
  readonly indentation: number;
  readonly maximumContentLength: number;
  readonly maximumLineLength: number;
  readonly locale: string;
  readonly newlineAtEnd: boolean;
  readonly metadataPolicy: ExecutionReportExportMetadataPolicy;
}

export interface ExecutionReportExportFormatDetails {
  readonly format: ExecutionReportExportFormat;
  readonly contentType: ExecutionReportExportContentType;
  readonly mediaType: ExecutionReportExportMediaType;
  readonly fileExtension: string;
  readonly characterEncoding: ExecutionReportExportEncoding;
}

export interface ExecutionReportExportPolicy {
  readonly format?: ExecutionReportExportFormat | string;
  readonly includeSections?: readonly ExecutionReportSectionId[];
  readonly excludeSections?: readonly ExecutionReportSectionId[];
  readonly includeOverview?: boolean;
  readonly includeLifecycle?: boolean;
  readonly includeTimeline?: boolean;
  readonly includeStages?: boolean;
  readonly includeMetrics?: boolean;
  readonly includeProvider?: boolean;
  readonly includeTokens?: boolean;
  readonly includeSafety?: boolean;
  readonly includeConfidence?: boolean;
  readonly includeRetries?: boolean;
  readonly includeFallback?: boolean;
  readonly includeDiagnostics?: boolean;
  readonly includeRecommendations?: boolean;
  readonly includeWarnings?: boolean;
  readonly includeValidation?: boolean;
  readonly includeMetadata?: boolean;
  readonly includeUnavailableSections?: boolean;
  readonly includeEmptySections?: boolean;
  readonly includeDiagnosticEvidence?: boolean;
  readonly includeSourceSummary?: boolean;
  readonly includeSectionData?: boolean;
  readonly includeExportWarnings?: boolean;
  readonly allowPartialReport?: boolean;
  readonly allowInvalidReport?: boolean;
  readonly prettyPrint?: boolean;
  readonly prettyJson?: boolean;
  readonly indentation?: number;
  readonly lineSeparator?: ExecutionReportExportLineSeparator;
  readonly newlineAtEnd?: boolean;
  readonly maximumContentLength?: number;
  readonly maximumLineLength?: number;
  readonly maximumSections?: number;
  readonly maximumTimelineEntries?: number;
  readonly maximumStageEntries?: number;
  readonly maximumStageReports?: number;
  readonly maximumDiagnostics?: number;
  readonly maximumRecommendations?: number;
  readonly maximumWarnings?: number;
  readonly maximumEvidenceEntries?: number;
  readonly maximumMetadataEntries?: number;
  readonly maximumStringLength?: number;
  readonly maximumDepth?: number;
  readonly maximumTableRows?: number;
  readonly maximumCellLength?: number;
  readonly maximumWrappedLinesPerValue?: number;
  readonly truncationBehavior?: ExecutionReportExportTruncationBehavior;
  readonly markdownHeadingLevel?: 1 | 2 | 3;
  readonly freezeOutput?: boolean;
}

export interface ResolvedExecutionReportExportPolicy {
  readonly format: ExecutionReportExportFormat;
  readonly includeSections: readonly ExecutionReportSectionId[];
  readonly excludeSections: readonly ExecutionReportSectionId[];
  readonly includeOverview: boolean;
  readonly includeLifecycle: boolean;
  readonly includeTimeline: boolean;
  readonly includeStages: boolean;
  readonly includeMetrics: boolean;
  readonly includeProvider: boolean;
  readonly includeTokens: boolean;
  readonly includeSafety: boolean;
  readonly includeConfidence: boolean;
  readonly includeRetries: boolean;
  readonly includeFallback: boolean;
  readonly includeDiagnostics: boolean;
  readonly includeRecommendations: boolean;
  readonly includeWarnings: boolean;
  readonly includeValidation: boolean;
  readonly includeMetadata: boolean;
  readonly includeUnavailableSections: boolean;
  readonly includeEmptySections: boolean;
  readonly includeDiagnosticEvidence: boolean;
  readonly includeSourceSummary: boolean;
  readonly includeSectionData: boolean;
  readonly includeExportWarnings: boolean;
  readonly allowPartialReport: boolean;
  readonly allowInvalidReport: boolean;
  readonly prettyPrint: boolean;
  readonly indentation: number;
  readonly lineSeparator: ExecutionReportExportLineSeparator;
  readonly newlineAtEnd: boolean;
  readonly maximumContentLength: number;
  readonly maximumLineLength: number;
  readonly maximumSections: number;
  readonly maximumTimelineEntries: number;
  readonly maximumStageEntries: number;
  readonly maximumDiagnostics: number;
  readonly maximumRecommendations: number;
  readonly maximumWarnings: number;
  readonly maximumEvidenceEntries: number;
  readonly maximumMetadataEntries: number;
  readonly maximumStringLength: number;
  readonly maximumDepth: number;
  readonly maximumTableRows: number;
  readonly maximumCellLength: number;
  readonly maximumWrappedLinesPerValue: number;
  readonly truncationBehavior: ExecutionReportExportTruncationBehavior;
  readonly markdownHeadingLevel: 1 | 2 | 3;
  readonly freezeOutput: boolean;
}

export type ExportPolicy = ExecutionReportExportPolicy;
export type ResolvedExportPolicy = ResolvedExecutionReportExportPolicy;

export interface ExecutionReportExportOptions {
  readonly format?: ExecutionReportExportFormat | string;
  readonly policy?: Partial<ExecutionReportExportPolicy>;
  readonly context?: ExecutionReportExportContextInput;
}

export interface ExecutionReportExportRequest {
  readonly report: ExecutionReportSnapshot;
  readonly format?: ExecutionReportExportFormat | string;
  readonly policy?: Partial<ExecutionReportExportPolicy>;
  readonly context?: ExecutionReportExportContextInput;
}

export type ExportRequest = ExecutionReportExportRequest;

export type ExecutionReportExportWarningSource =
  | 'export-policy'
  | 'export-validator'
  | 'export-builder'
  | 'export-registry'
  | 'json-exporter'
  | 'markdown-exporter'
  | 'text-exporter';

export type ExecutionReportExportWarningCode =
  | 'EXPORT_REPORT_PARTIAL'
  | 'EXPORT_REPORT_INVALID'
  | 'EXPORT_SECTION_OMITTED'
  | 'EXPORT_SECTION_UNAVAILABLE'
  | 'EXPORT_CONTENT_TRUNCATED'
  | 'EXPORT_TIMELINE_TRUNCATED'
  | 'EXPORT_STAGES_TRUNCATED'
  | 'EXPORT_DIAGNOSTICS_TRUNCATED'
  | 'EXPORT_RECOMMENDATIONS_TRUNCATED'
  | 'EXPORT_WARNINGS_TRUNCATED'
  | 'EXPORT_EVIDENCE_TRUNCATED'
  | 'EXPORT_METADATA_TRUNCATED'
  | 'EXPORT_LINE_WRAPPED'
  | 'EXPORT_VALUE_SANITIZED'
  | 'EXPORT_UNSAFE_VALUE_REMOVED'
  | 'EXPORT_POLICY_DEFAULTED'
  | 'EXPORT_FORMAT_ALIAS_USED'
  | 'EXPORT_VALIDATION_WARNING'
  | 'EXPORT_SECTION_DATA_OMITTED'
  | 'EXPORT_SOURCE_SUMMARY_OMITTED'
  | 'EXPORT_WARNINGS_OMITTED'
  | 'EXPORT_VALIDATION_OMITTED'
  | 'EXPORT_METADATA_OMITTED';

export type ExecutionReportExportValidationCode =
  | 'EXPORT_REPORT_SHAPE_INVALID'
  | 'EXPORT_REPORT_INVALID'
  | 'EXPORT_SECTION_SELECTION_EMPTY'
  | 'EXPORT_SERIALIZATION_UNSAFE'
  | 'EXPORT_CONTENT_EMPTY'
  | 'EXPORT_CONTENT_LIMIT_EXCEEDED'
  | 'EXPORT_LINE_LIMIT_EXCEEDED'
  | 'EXPORT_LINE_SEPARATOR_INVALID'
  | 'EXPORT_MARKDOWN_INVALID'
  | 'EXPORT_JSON_INVALID'
  | 'EXPORT_TEXT_INVALID'
  | 'EXPORT_SNAPSHOT_INVALID';

export type ExecutionReportExportJsonPrimitive = string | number | boolean | null;
export type ExecutionReportExportJsonValue = ExecutionReportExportJsonPrimitive | readonly ExecutionReportExportJsonValue[] | ExecutionReportExportJsonObject;

export interface ExecutionReportExportJsonObject {
  readonly [key: string]: ExecutionReportExportJsonValue;
}

export interface ExecutionReportExportWarning {
  readonly code: ExecutionReportExportWarningCode | string;
  readonly source: ExecutionReportExportWarningSource;
  readonly format: ExecutionReportExportFormat;
  readonly message: string;
  readonly reportId?: string;
  readonly executionId?: ExecutionReportExportExecutionId;
  readonly sectionId?: ExecutionReportSectionId;
  readonly originalCount?: number;
  readonly retainedCount?: number;
  readonly metadata?: ReportSafeMetadata;
}

export type ExportWarning = ExecutionReportExportWarning;

export interface ExecutionReportExportValidationIssue {
  readonly code: ExecutionReportExportValidationCode | string;
  readonly message: string;
  readonly format?: ExecutionReportExportFormat;
  readonly reportId?: string;
  readonly executionId?: ExecutionReportExportExecutionId;
  readonly sectionId?: ExecutionReportSectionId;
  readonly metadata?: ReportSafeMetadata;
}

export interface ExecutionReportExportValidationResult {
  readonly valid: boolean;
  readonly formatValid: boolean;
  readonly reportValid: boolean;
  readonly policyValid: boolean;
  readonly contentValid: boolean;
  readonly serializationValid: boolean;
  readonly lineSeparatorsValid: boolean;
  readonly limitsValid: boolean;
  readonly sanitizationValid: boolean;
  readonly errors: readonly ExecutionReportExportValidationIssue[];
  readonly warnings: readonly ExecutionReportExportWarning[];
  readonly contentLength: number;
  readonly lineCount: number;
  readonly truncated: boolean;
  readonly sanitized: boolean;
  readonly checkedSections: readonly ExecutionReportSectionId[];
  readonly exportedSections: readonly ExecutionReportSectionId[];
  readonly omittedSections: readonly ExecutionReportSectionId[];
  readonly serializationSafe: boolean;
}

export type ExportValidationResult = ExecutionReportExportValidationResult;

export interface ExecutionReportExportMetadata {
  readonly generatedBy: string;
  readonly exporterVersion: string;
  readonly exportSchemaVersion: string;
  readonly reportSchemaVersion: string;
  readonly reportVersion: string;
  readonly format: ExecutionReportExportFormat;
  readonly contentType: ExecutionReportExportContentType;
  readonly encoding: ExecutionReportExportEncoding;
  readonly policyFingerprint: string;
  readonly safeTags: readonly string[];
}

export type ExportMetadata = ExecutionReportExportMetadata;

export interface ExecutionReportExportDocument {
  readonly exportSchemaVersion: string;
  readonly exporterVersion: string;
  readonly format: ExecutionReportExportFormat;
  readonly reportId: string;
  readonly executionId: ExecutionReportExportExecutionId;
  readonly createdAt: string;
  readonly report: ExecutionReportExportJsonObject;
  readonly exportMetadata: ExecutionReportExportMetadata;
  readonly warnings: readonly ExecutionReportExportWarning[];
  readonly validation: ExecutionReportExportValidationResult;
}

export interface ExecutionReportExportSnapshot {
  readonly exportSchemaVersion: string;
  readonly exporterVersion: string;
  readonly exportId: string;
  readonly format: ExecutionReportExportFormat;
  readonly content: string;
  readonly contentType: ExecutionReportExportContentType;
  readonly mediaType: ExecutionReportExportMediaType;
  readonly fileExtension: string;
  readonly characterEncoding: ExecutionReportExportEncoding;
  readonly createdAt: string;
  readonly reportId: string;
  readonly executionId: ExecutionReportExportExecutionId;
  readonly reportSchemaVersion: string;
  readonly reportVersion: string;
  readonly contentLength: number;
  readonly lineCount: number;
  readonly metadata: ExecutionReportExportMetadata;
  readonly warnings: readonly ExecutionReportExportWarning[];
  readonly validation: ExecutionReportExportValidationResult;
  readonly exportedSections: readonly ExecutionReportSectionId[];
  readonly omittedSections: readonly ExecutionReportSectionId[];
  readonly document: ExecutionReportExportDocument;
}

export type ExportSnapshot = ExecutionReportExportSnapshot;
export type ExecutionReportExportResult = ExecutionReportExportSnapshot;

export interface ExecutionReportExporterResult {
  readonly format: ExecutionReportExportFormat;
  readonly content: string;
  readonly contentType: ExecutionReportExportContentType;
  readonly fileExtension: string;
  readonly characterEncoding: ExecutionReportExportEncoding;
  readonly document: ExecutionReportExportDocument;
  readonly warnings: readonly ExecutionReportExportWarning[];
  readonly exportedSections: readonly ExecutionReportSectionId[];
  readonly omittedSections: readonly ExecutionReportSectionId[];
  readonly truncated: boolean;
  readonly sanitized: boolean;
}

export type ExporterResult = ExecutionReportExporterResult;

export interface ExecutionReportExporter {
  readonly format: ExecutionReportExportFormat;
  export(report: ExecutionReportSnapshot, policy: ResolvedExecutionReportExportPolicy, context: ExecutionReportExportContext): ExecutionReportExporterResult;
}

export interface ExecutionReportExportBuilderInput {
  readonly report: ExecutionReportSnapshot;
  readonly format: ExecutionReportExportFormat | string;
  readonly policy?: Partial<ExecutionReportExportPolicy>;
  readonly context?: ExecutionReportExportContextInput;
  readonly registry?: ExecutionReportExporterRegistry;
}

export type ExecutionReportExportBuildInput = ExecutionReportExportBuilderInput;

export interface ExecutionReportExportBuildResult {
  readonly snapshot: ExecutionReportExportSnapshot;
  readonly policy: ResolvedExecutionReportExportPolicy;
  readonly context: ExecutionReportExportContext;
  readonly validation: ExecutionReportExportValidationResult;
  readonly warnings: readonly ExecutionReportExportWarning[];
  readonly reportId: string;
  readonly executionId: ExecutionReportExportExecutionId;
  readonly createdAt: string;
}

export interface ExecutionReportExportBuilder {
  build(input: ExecutionReportExportBuilderInput): ExecutionReportExportBuildResult;
}

export interface ExecutionReportExporterRegistry {
  resolve(format: ExecutionReportExportFormat): ExecutionReportExporter;
  getSupportedFormats(): readonly ExecutionReportExportFormat[];
  has(format: ExecutionReportExportFormat): boolean;
  withExporter(exporter: ExecutionReportExporter): ExecutionReportExporterRegistry;
}

export type ExporterRegistry = ExecutionReportExporterRegistry;

export interface ExecutionReportExportServiceDependencies {
  readonly defaultPolicy?: Partial<ExecutionReportExportPolicy>;
  readonly defaultContext?: ExecutionReportExportContextInput;
  readonly registry?: ExecutionReportExporterRegistry;
  readonly builder?: ExecutionReportExportBuilder;
}

export interface ExecutionReportExportSuccess {
  readonly ok: true;
  readonly value: ExecutionReportExportSnapshot;
}

export interface ExecutionReportExportFailure {
  readonly ok: false;
  readonly error: ExecutionReportExportError;
}

export type ExportResult = ExecutionReportExportSuccess | ExecutionReportExportFailure;

export interface ExecutionReportExportService {
  export(request: ExecutionReportExportRequest): ExportResult;
  exportOrThrow(request: ExecutionReportExportRequest): ExecutionReportExportSnapshot;
  exportReport(report: ExecutionReportSnapshot, options?: ExecutionReportExportOptions): ExecutionReportExportSnapshot;
  exportJson(report: ExecutionReportSnapshot, options?: Omit<ExecutionReportExportOptions, 'format'>): ExecutionReportExportSnapshot;
  exportMarkdown(report: ExecutionReportSnapshot, options?: Omit<ExecutionReportExportOptions, 'format'>): ExecutionReportExportSnapshot;
  exportText(report: ExecutionReportSnapshot, options?: Omit<ExecutionReportExportOptions, 'format'>): ExecutionReportExportSnapshot;
}

export interface ExecutionReportExportQuery {
  getFormat(result: ExecutionReportExportSnapshot): ExecutionReportExportFormat;
  getContent(result: ExecutionReportExportSnapshot): string;
  getContentType(result: ExecutionReportExportSnapshot): ExecutionReportExportContentType;
  getEncoding(result: ExecutionReportExportSnapshot): ExecutionReportExportEncoding;
  getReportId(result: ExecutionReportExportSnapshot): string;
  getExecutionId(result: ExecutionReportExportSnapshot): ExecutionReportExportExecutionId;
  getWarnings(result: ExecutionReportExportSnapshot): readonly ExecutionReportExportWarning[];
  getValidation(result: ExecutionReportExportSnapshot): ExecutionReportExportValidationResult;
  getMetadata(result: ExecutionReportExportSnapshot): ExecutionReportExportMetadata;
  getContentLength(result: ExecutionReportExportSnapshot): number;
  getLineCount(result: ExecutionReportExportSnapshot): number;
  getDocument(result: ExecutionReportExportSnapshot): ExecutionReportExportDocument;
  getExportedSections(result: ExecutionReportExportSnapshot): readonly ExecutionReportSectionId[];
  getOmittedSections(result: ExecutionReportExportSnapshot): readonly ExecutionReportSectionId[];
  hasWarnings(result: ExecutionReportExportSnapshot): boolean;
  isValid(result: ExecutionReportExportSnapshot): boolean;
  isJson(result: ExecutionReportExportSnapshot): boolean;
  isMarkdown(result: ExecutionReportExportSnapshot): boolean;
  isText(result: ExecutionReportExportSnapshot): boolean;
  wasTruncated(result: ExecutionReportExportSnapshot): boolean;
  wasSanitized(result: ExecutionReportExportSnapshot): boolean;
}

export type ExportQuery = ExecutionReportExportQuery;
