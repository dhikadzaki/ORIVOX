import type { DiagnosticSeverity } from '../diagnostics/index.js';
import type { ExecutionReportMetadata, ExecutionReportQuery, ExecutionReportSection, ExecutionReportSectionId, ExecutionReportSnapshot, ExecutionReportSummary, ExecutionReportValidationResult, ExecutionReportWarning, ProjectedDiagnosticFinding, ProjectedRecommendation, StageReport } from './report.types.js';

export const getExecutionReportStatus = (report: ExecutionReportSnapshot) => report.status;

export const getExecutionReportSummary = (report: ExecutionReportSnapshot) => report.summary;

export const getExecutionReportSections = (report: ExecutionReportSnapshot): readonly ExecutionReportSection[] => report.sections;

export const getExecutionReportSection = (report: ExecutionReportSnapshot, sectionId: ExecutionReportSectionId): ExecutionReportSection | undefined =>
  report.sections.find((section) => section.id === sectionId);

export const getReportSection = getExecutionReportSection;

export const getOverviewSection = (report: ExecutionReportSnapshot): ExecutionReportSection | undefined => getExecutionReportSection(report, 'overview');

export const getOverview = getOverviewSection;

export const getLifecycle = (report: ExecutionReportSnapshot): ExecutionReportSection | undefined => getExecutionReportSection(report, 'lifecycle');

export const getTimeline = (report: ExecutionReportSnapshot): ExecutionReportSection | undefined => getExecutionReportSection(report, 'timeline');

export const getMetrics = (report: ExecutionReportSnapshot): ExecutionReportSection | undefined => getExecutionReportSection(report, 'metrics');

export const getProvider = (report: ExecutionReportSnapshot): ExecutionReportSection | undefined => getExecutionReportSection(report, 'provider');

export const getTokens = (report: ExecutionReportSnapshot): ExecutionReportSection | undefined => getExecutionReportSection(report, 'tokens');

export const getSafety = (report: ExecutionReportSnapshot): ExecutionReportSection | undefined => getExecutionReportSection(report, 'safety');

export const getConfidence = (report: ExecutionReportSnapshot): ExecutionReportSection | undefined => getExecutionReportSection(report, 'confidence');

export const getRetry = (report: ExecutionReportSnapshot): ExecutionReportSection | undefined => getExecutionReportSection(report, 'retries');

export const getRetries = getRetry;

export const getFallback = (report: ExecutionReportSnapshot): ExecutionReportSection | undefined => getExecutionReportSection(report, 'fallback');

export const getValidationSection = (report: ExecutionReportSnapshot): ExecutionReportSection | undefined => getExecutionReportSection(report, 'validation');

export const getValidation = (report: ExecutionReportSnapshot): ExecutionReportValidationResult => report.validation;

export const getSummary = (report: ExecutionReportSnapshot): ExecutionReportSummary => report.summary;

export const getMetadata = (report: ExecutionReportSnapshot): ExecutionReportMetadata => report.metadata;

export const getExecutionReportWarnings = (report: ExecutionReportSnapshot): readonly ExecutionReportWarning[] => report.warnings;

export const getWarnings = getExecutionReportWarnings;

export const hasWarnings = (report: ExecutionReportSnapshot): boolean => report.warnings.length > 0;

export const hasSection = (report: ExecutionReportSnapshot, sectionId: ExecutionReportSectionId): boolean => getExecutionReportSection(report, sectionId) !== undefined;

export const getWarningsBySource = (report: ExecutionReportSnapshot, source: ExecutionReportWarning['source']): readonly ExecutionReportWarning[] =>
  Object.freeze(report.warnings.filter((warning) => warning.source === source));

export const getExecutionReportDiagnostics = (report: ExecutionReportSnapshot): readonly ProjectedDiagnosticFinding[] => {
  const data = getExecutionReportSection(report, 'diagnostics')?.data as { readonly findings?: readonly ProjectedDiagnosticFinding[] } | undefined;
  return Object.freeze([...(data?.findings ?? [])]);
};

export const getReportDiagnostics = getExecutionReportDiagnostics;

export const getReportDiagnosticsBySeverity = (report: ExecutionReportSnapshot, severity: DiagnosticSeverity): readonly ProjectedDiagnosticFinding[] =>
  Object.freeze(getExecutionReportDiagnostics(report).filter((diagnostic) => diagnostic.severity === severity));

export const hasCriticalReportDiagnostics = (report: ExecutionReportSnapshot): boolean => getReportDiagnosticsBySeverity(report, 'critical').length > 0;

export const getExecutionReportRecommendations = (report: ExecutionReportSnapshot): readonly ProjectedRecommendation[] => {
  const data = getExecutionReportSection(report, 'recommendations')?.data as { readonly recommendations?: readonly ProjectedRecommendation[] } | undefined;
  return Object.freeze([...(data?.recommendations ?? [])]);
};

export const getReportRecommendations = getExecutionReportRecommendations;

export const getExecutionReportStageReports = (report: ExecutionReportSnapshot): readonly StageReport[] => {
  const data = getExecutionReportSection(report, 'stages')?.data as { readonly stageReports?: readonly StageReport[] } | undefined;
  return Object.freeze([...(data?.stageReports ?? [])]);
};

export const getStages = getExecutionReportStageReports;

const getReportStageById = (report: ExecutionReportSnapshot, stageId: string): readonly StageReport[] =>
  Object.freeze(getExecutionReportStageReports(report).filter((stage) => stage.stageId === stageId));

export const getStageOccurrence = (report: ExecutionReportSnapshot, stageId: string, occurrence: number): StageReport | undefined =>
  getExecutionReportStageReports(report).find((stage) => stage.stageId === stageId && stage.occurrence === occurrence);

export const getUnavailableReportSections = (report: ExecutionReportSnapshot): readonly ExecutionReportSection[] =>
  Object.freeze(report.sections.filter((section) => section.status === 'unavailable' || section.status === 'invalid'));

export const isExecutionReportComplete = (report: ExecutionReportSnapshot): boolean => report.status === 'complete' && report.validation.valid;

export const isComplete = isExecutionReportComplete;

export const isExecutionReportPartial = (report: ExecutionReportSnapshot): boolean => report.status === 'partial';

export const isPartialReport = isExecutionReportPartial;

export const isInvalid = (report: ExecutionReportSnapshot): boolean => report.status === 'invalid' || !report.validation.valid;

export const isExecutionReportValid = (report: ExecutionReportSnapshot): boolean => report.validation.valid;

export const isReportHealthy = (report: ExecutionReportSnapshot): boolean => report.validation.valid && report.status === 'complete' && report.summary.diagnosticsStatus === 'healthy';

export const reportQuery: ExecutionReportQuery = Object.freeze({
  getOverview,
  getLifecycle,
  getTimeline,
  getStages,
  getStageById: getReportStageById,
  getStageOccurrence,
  getMetrics,
  getProvider,
  getTokens,
  getSafety,
  getConfidence,
  getRetry,
  getRetries,
  getFallback,
  getSection: getExecutionReportSection,
  hasSection,
  getWarnings,
  getDiagnostics: getExecutionReportDiagnostics,
  getRecommendations: getExecutionReportRecommendations,
  getValidation,
  getSummary,
  getMetadata,
  hasWarnings,
  hasCriticalDiagnostics: hasCriticalReportDiagnostics,
  isComplete,
  isPartial: isExecutionReportPartial,
  isInvalid,
  isHealthy: isReportHealthy,
});
