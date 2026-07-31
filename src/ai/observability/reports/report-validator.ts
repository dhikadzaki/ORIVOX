import { containsForbiddenReportContent } from './report-source.js';
import { MANDATORY_REPORT_SECTIONS, REPORT_SCHEMA_VERSION, REPORT_SECTION_ORDER, isReportSectionId } from './report-status.js';
import { DEFAULT_REPORT_POLICY, resolveReportPolicy } from './report-policy.js';
import type { ExecutionReportMetadata, ExecutionReportPolicy, ExecutionReportSection, ExecutionReportSectionId, ExecutionReportSnapshot, ExecutionReportSummary, ExecutionReportValidationIssue, ExecutionReportValidationResult, ExecutionReportValidator, ExecutionReportWarning, ExecutionReportSourceSummary } from './report.types.js';

export const createExecutionReportValidation = (details: {
  readonly errors?: readonly ExecutionReportValidationIssue[];
  readonly warnings?: readonly ExecutionReportWarning[];
  readonly sourceConsistency?: ExecutionReportValidationResult['sourceConsistency'];
  readonly projectionComplete?: boolean;
  readonly serializationSafe?: boolean;
  readonly checkedSections?: readonly ExecutionReportSectionId[];
  readonly completeSections?: readonly ExecutionReportSectionId[];
  readonly partialSections?: readonly ExecutionReportSectionId[];
  readonly unavailableSections?: readonly ExecutionReportSectionId[];
  readonly omittedSections?: readonly ExecutionReportSectionId[];
  readonly unsafeValuesRemoved?: number;
  readonly duplicateCount?: number;
} = {}): ExecutionReportValidationResult => Object.freeze({
  valid: (details.errors ?? []).length === 0,
  errors: Object.freeze([...(details.errors ?? [])]),
  warnings: Object.freeze([...(details.warnings ?? [])]),
  sourceConsistency: details.sourceConsistency ?? 'unavailable',
  projectionComplete: details.projectionComplete ?? (details.errors ?? []).length === 0,
  serializationSafe: details.serializationSafe ?? true,
  checkedSections: Object.freeze([...(details.checkedSections ?? [])]),
  completeSections: Object.freeze([...(details.completeSections ?? [])]),
  partialSections: Object.freeze([...(details.partialSections ?? [])]),
  unavailableSections: Object.freeze([...(details.unavailableSections ?? [])]),
  omittedSections: Object.freeze([...(details.omittedSections ?? [])]),
  unsafeValuesRemoved: details.unsafeValuesRemoved ?? 0,
  duplicateCount: details.duplicateCount ?? 0,
});

const sectionIds = (sections: readonly ExecutionReportSection[]): readonly ExecutionReportSectionId[] => Object.freeze(sections.map((section) => section.id));

const countDuplicateSections = (sections: readonly ExecutionReportSection[], errors: ExecutionReportValidationIssue[]): number => {
  const seen = new Set<ExecutionReportSectionId>();
  let duplicates = 0;
  for (const section of sections) {
    if (seen.has(section.id)) {
      duplicates += 1;
      errors.push({ code: 'REPORT_SECTION_DUPLICATE', message: `Duplicate report section '${section.id}'.`, sectionId: section.id });
    }
    seen.add(section.id);
  }
  return duplicates;
};

const validateSectionOrder = (sections: readonly ExecutionReportSection[], errors: ExecutionReportValidationIssue[]): void => {
  let previous = 0;
  for (const section of sections) {
    if (!isReportSectionId(section.id)) {
      errors.push({ code: 'REPORT_SECTION_ID_INVALID', message: 'Report section has an invalid ID.' });
      continue;
    }
    if (section.order <= previous) {
      errors.push({ code: 'REPORT_SECTION_ORDER_INVALID', message: 'Report sections must follow canonical order.', sectionId: section.id });
    }
    if (REPORT_SECTION_ORDER[section.order - 1] !== section.id) {
      errors.push({ code: 'REPORT_SECTION_ORDER_INVALID', message: `Report section '${section.id}' has an invalid canonical order.`, sectionId: section.id });
    }
    previous = section.order;
  }
};

const getSectionData = <T extends Record<string, unknown>>(sections: readonly ExecutionReportSection[], sectionId: ExecutionReportSectionId): T | undefined =>
  sections.find((section) => section.id === sectionId)?.data as T | undefined;

export const validateExecutionReportStructure = (details: {
  readonly executionId: string;
  readonly sections: readonly ExecutionReportSection[];
  readonly sourceSummary: ExecutionReportSourceSummary;
  readonly summary: ExecutionReportSummary;
  readonly warnings: readonly ExecutionReportWarning[];
  readonly metadata: ExecutionReportMetadata;
  readonly policy: ExecutionReportPolicy;
  readonly unsafeValuesRemoved: number;
}): ExecutionReportValidationResult => {
  const errors: ExecutionReportValidationIssue[] = [];
  let duplicateCount = countDuplicateSections(details.sections, errors);
  const ids = sectionIds(details.sections);
  validateSectionOrder(details.sections, errors);
  for (const required of details.policy.requiredSections) {
    if (!ids.includes(required)) {
      errors.push({ code: 'REPORT_REQUIRED_SECTION_MISSING', message: `Required report section '${required}' is missing.`, sectionId: required });
    }
  }
  for (const mandatory of MANDATORY_REPORT_SECTIONS) {
    if (!ids.includes(mandatory)) {
      errors.push({ code: 'REPORT_MANDATORY_SECTION_MISSING', message: `Mandatory report section '${mandatory}' is missing.`, sectionId: mandatory });
    }
  }
  if (details.sourceSummary.sourceConsistency !== 'consistent') {
    errors.push({ code: 'REPORT_SOURCE_EXECUTION_ID_MISMATCH', message: 'Execution report sources must share the same execution ID.', executionId: details.executionId, metadata: { sourceExecutionIds: details.sourceSummary.sourceExecutionIds } });
  }
  if (details.sourceSummary.timelineSchemaVersion.length === 0 || details.sourceSummary.metricsSchemaVersion.length === 0 || details.sourceSummary.diagnosticsSchemaVersion.length === 0) {
    errors.push({ code: 'REPORT_SOURCE_SCHEMA_INVALID', message: 'Report source schema versions must be present.', executionId: details.executionId });
  }
  if (details.sourceSummary.timelineSchemaVersion !== REPORT_SCHEMA_VERSION || details.sourceSummary.metricsSchemaVersion !== REPORT_SCHEMA_VERSION || details.sourceSummary.diagnosticsSchemaVersion !== REPORT_SCHEMA_VERSION) {
    errors.push({ code: 'REPORT_SOURCE_SCHEMA_UNSUPPORTED', message: 'Report source schema versions must be compatible with report schema 1.0.', executionId: details.executionId, metadata: { timelineSchemaVersion: details.sourceSummary.timelineSchemaVersion, metricsSchemaVersion: details.sourceSummary.metricsSchemaVersion, diagnosticsSchemaVersion: details.sourceSummary.diagnosticsSchemaVersion } });
  }
  if (details.sections.length > REPORT_SECTION_ORDER.length) {
    errors.push({ code: 'REPORT_SECTION_COUNT_INVALID', message: 'Report contains more sections than the canonical order allows.', executionId: details.executionId });
  }
  if (details.warnings.length > details.policy.maximumWarnings) {
    errors.push({ code: 'REPORT_WARNING_LIMIT_EXCEEDED', message: 'Report warning limit exceeded.', executionId: details.executionId });
  }
  const diagnosticsData = getSectionData<{ totalDiagnostics?: unknown }>(details.sections, 'diagnostics');
  if (typeof diagnosticsData?.totalDiagnostics === 'number' && diagnosticsData.totalDiagnostics !== details.summary.totalDiagnostics) {
    errors.push({ code: 'REPORT_DIAGNOSTIC_COUNT_MISMATCH', message: 'Report summary diagnostic count differs from diagnostics section.', executionId: details.executionId, sectionId: 'diagnostics' });
  }
  const recommendationsData = getSectionData<{ total?: unknown }>(details.sections, 'recommendations');
  if (typeof recommendationsData?.total === 'number' && recommendationsData.total !== details.summary.recommendationCount) {
    errors.push({ code: 'REPORT_RECOMMENDATION_COUNT_MISMATCH', message: 'Report summary recommendation count differs from recommendations section.', executionId: details.executionId, sectionId: 'recommendations' });
  }
  if (details.summary.warningCount !== details.warnings.length) {
    errors.push({ code: 'REPORT_WARNING_COUNT_MISMATCH', message: 'Report summary warning count differs from report warning list.', executionId: details.executionId, sectionId: 'warnings' });
  }
  const stageData = getSectionData<{ stageReports?: unknown }>(details.sections, 'stages');
  if (Array.isArray(stageData?.stageReports)) {
    const seenStages = new Set<string>();
    for (const stage of stageData.stageReports as readonly Record<string, unknown>[]) {
      const key = `${String(stage.stageId)}:${String(stage.occurrence)}`;
      if (seenStages.has(key)) {
        duplicateCount += 1;
        errors.push({ code: 'REPORT_STAGE_REPORT_DUPLICATE', message: `Duplicate stage report '${key}'.`, executionId: details.executionId, sectionId: 'stages' });
      }
      seenStages.add(key);
    }
  }
  if (containsForbiddenReportContent(details.metadata) || containsForbiddenReportContent(details.sections) || containsForbiddenReportContent(details.warnings)) {
    errors.push({ code: 'REPORT_UNSAFE_CONTENT', message: 'Execution report contains forbidden unsafe content.', executionId: details.executionId });
  }
  let serializationSafe = true;
  try {
    JSON.stringify({ sections: details.sections, sourceSummary: details.sourceSummary, summary: details.summary, warnings: details.warnings, metadata: details.metadata });
  } catch {
    serializationSafe = false;
    errors.push({ code: 'REPORT_SERIALIZATION_UNSAFE', message: 'Execution report structure must be JSON serializable.', executionId: details.executionId });
  }
  return createExecutionReportValidation({
    errors,
    warnings: details.warnings,
    sourceConsistency: details.sourceSummary.sourceConsistency,
    projectionComplete: errors.length === 0 && details.policy.requiredSections.every((sectionId) => ids.includes(sectionId)),
    serializationSafe,
    checkedSections: ids,
    completeSections: details.sections.filter((section) => section.status === 'complete').map((section) => section.id),
    partialSections: details.sections.filter((section) => section.status === 'partial').map((section) => section.id),
    unavailableSections: details.sections.filter((section) => section.status === 'unavailable').map((section) => section.id),
    omittedSections: details.sections.filter((section) => section.status === 'omitted').map((section) => section.id),
    unsafeValuesRemoved: details.unsafeValuesRemoved,
    duplicateCount,
  });
};

export class DefaultExecutionReportValidator implements ExecutionReportValidator {
  validate(report: ExecutionReportSnapshot, policy: Partial<ExecutionReportPolicy> = {}): ExecutionReportValidationResult {
    const resolvedPolicy = resolveReportPolicy({ ...DEFAULT_REPORT_POLICY, ...policy });
    return validateExecutionReportStructure({
      executionId: report.executionId,
      sections: report.sections,
      sourceSummary: report.sourceSummary,
      summary: report.summary,
      warnings: report.warnings,
      metadata: report.metadata,
      policy: resolvedPolicy,
      unsafeValuesRemoved: report.validation.unsafeValuesRemoved,
    });
  }
}

export const createExecutionReportValidator = (): ExecutionReportValidator => new DefaultExecutionReportValidator();
