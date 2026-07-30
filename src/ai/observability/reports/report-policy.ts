import { ExecutionReportError } from './report-errors.js';
import { MANDATORY_REPORT_SECTIONS, REPORT_SECTION_ORDER, isReportSectionId } from './report-status.js';
import type { ExecutionReportDeduplicationMode, ExecutionReportLimitMode, ExecutionReportPolicy, ExecutionReportSectionId } from './report.types.js';

export const DEFAULT_REPORT_POLICY: ExecutionReportPolicy = Object.freeze({
  includeSections: REPORT_SECTION_ORDER,
  excludeSections: Object.freeze([]),
  requiredSections: MANDATORY_REPORT_SECTIONS,
  includeTimelineEntries: true,
  includeStageDetails: true,
  includeMetricsDetails: true,
  includeDiagnosticEvidence: true,
  includeRecommendations: true,
  includeWarnings: true,
  includeValidationDetails: true,
  includeMetadata: true,
  allowPartialReport: true,
  strictSourceValidation: false,
  omitUnavailableOptionalSections: false,
  deduplicationMode: 'keep-first',
  limitExceededMode: 'warn',
  maximumSections: REPORT_SECTION_ORDER.length,
  maximumTimelineEntries: 256,
  maximumStageReports: 64,
  maximumDiagnostics: 128,
  maximumRecommendations: 64,
  maximumWarnings: 128,
  maximumEvidenceEntries: 8,
  maximumMetadataEntries: 16,
  maximumMetadataDepth: 4,
  maximumSummaryLength: 240,
  maximumTitleLength: 120,
  maximumLabelLength: 80,
  maximumTags: 16,
  freezeOutput: true,
});

const DEDUPLICATION_MODES: readonly ExecutionReportDeduplicationMode[] = Object.freeze(['reject', 'keep-first', 'keep-highest-priority', 'merge-safe']);
const LIMIT_MODES: readonly ExecutionReportLimitMode[] = Object.freeze(['reject', 'warn', 'truncate']);

const assertBoolean = (value: unknown, name: string): void => {
  if (typeof value !== 'boolean') {
    throw new ExecutionReportError({ code: 'REPORT_CONFIGURATION_ERROR', message: `${name} must be a boolean.` });
  }
};

const assertPositiveInteger = (value: unknown, name: string, max: number): void => {
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0 || value > max) {
    throw new ExecutionReportError({ code: 'REPORT_CONFIGURATION_ERROR', message: `${name} must be an integer between 1 and ${max}.` });
  }
};

const assertDeduplicationMode = (value: unknown, name: string): void => {
  if (typeof value !== 'string' || !DEDUPLICATION_MODES.includes(value as ExecutionReportDeduplicationMode)) {
    throw new ExecutionReportError({ code: 'REPORT_CONFIGURATION_ERROR', message: `${name} must be reject, keep-first, keep-highest-priority, or merge-safe.` });
  }
};

const assertLimitMode = (value: unknown, name: string): void => {
  if (typeof value !== 'string' || !LIMIT_MODES.includes(value as ExecutionReportLimitMode)) {
    throw new ExecutionReportError({ code: 'REPORT_CONFIGURATION_ERROR', message: `${name} must be reject, warn, or truncate.` });
  }
};

function assertSectionArray(value: readonly unknown[], name: string): asserts value is readonly ExecutionReportSectionId[] {
  for (const item of value) {
    if (!isReportSectionId(item)) {
      throw new ExecutionReportError({ code: 'REPORT_POLICY_INVALID', message: `${name} contains an unknown report section.` });
    }
  }
}

const uniqueSections = (sections: readonly ExecutionReportSectionId[]): readonly ExecutionReportSectionId[] => {
  const seen = new Set<ExecutionReportSectionId>();
  const unique: ExecutionReportSectionId[] = [];
  for (const section of sections) {
    if (seen.has(section)) continue;
    seen.add(section);
    unique.push(section);
  }
  return Object.freeze(unique);
};

export const resolveReportPolicy = (input: Partial<ExecutionReportPolicy> = {}): ExecutionReportPolicy => {
  const includeSections = uniqueSections(input.includeSections ?? DEFAULT_REPORT_POLICY.includeSections);
  const excludeSections = uniqueSections(input.excludeSections ?? DEFAULT_REPORT_POLICY.excludeSections);
  const requiredSections = uniqueSections(input.requiredSections ?? DEFAULT_REPORT_POLICY.requiredSections);
  assertSectionArray(includeSections, 'includeSections');
  assertSectionArray(excludeSections, 'excludeSections');
  assertSectionArray(requiredSections, 'requiredSections');
  for (const required of requiredSections) {
    if (excludeSections.includes(required)) {
      throw new ExecutionReportError({ code: 'REPORT_POLICY_INVALID', message: `Required report section '${required}' cannot be excluded.`, sectionId: required });
    }
    if (!includeSections.includes(required)) {
      throw new ExecutionReportError({ code: 'REPORT_POLICY_INVALID', message: `Required report section '${required}' must be included.`, sectionId: required });
    }
  }
  for (const mandatory of MANDATORY_REPORT_SECTIONS) {
    if (!includeSections.includes(mandatory) || excludeSections.includes(mandatory)) {
      throw new ExecutionReportError({ code: 'REPORT_POLICY_INVALID', message: `Mandatory report section '${mandatory}' cannot be omitted by policy.`, sectionId: mandatory });
    }
  }
  const policy: ExecutionReportPolicy = Object.freeze({
    ...DEFAULT_REPORT_POLICY,
    ...input,
    includeSections,
    excludeSections,
    requiredSections,
  });
  assertBoolean(policy.includeTimelineEntries, 'includeTimelineEntries');
  assertBoolean(policy.includeStageDetails, 'includeStageDetails');
  assertBoolean(policy.includeMetricsDetails, 'includeMetricsDetails');
  assertBoolean(policy.includeDiagnosticEvidence, 'includeDiagnosticEvidence');
  assertBoolean(policy.includeRecommendations, 'includeRecommendations');
  assertBoolean(policy.includeWarnings, 'includeWarnings');
  assertBoolean(policy.includeValidationDetails, 'includeValidationDetails');
  assertBoolean(policy.includeMetadata, 'includeMetadata');
  assertBoolean(policy.allowPartialReport, 'allowPartialReport');
  assertBoolean(policy.strictSourceValidation, 'strictSourceValidation');
  assertBoolean(policy.omitUnavailableOptionalSections, 'omitUnavailableOptionalSections');
  assertDeduplicationMode(policy.deduplicationMode, 'deduplicationMode');
  assertLimitMode(policy.limitExceededMode, 'limitExceededMode');
  assertPositiveInteger(policy.maximumSections, 'maximumSections', REPORT_SECTION_ORDER.length);
  if (policy.maximumSections < policy.requiredSections.length) {
    throw new ExecutionReportError({ code: 'REPORT_POLICY_INVALID', message: 'maximumSections must allow all required report sections.' });
  }
  assertPositiveInteger(policy.maximumTimelineEntries, 'maximumTimelineEntries', 10_000);
  assertPositiveInteger(policy.maximumStageReports, 'maximumStageReports', 1_000);
  assertPositiveInteger(policy.maximumDiagnostics, 'maximumDiagnostics', 10_000);
  assertPositiveInteger(policy.maximumRecommendations, 'maximumRecommendations', 10_000);
  assertPositiveInteger(policy.maximumWarnings, 'maximumWarnings', 10_000);
  assertPositiveInteger(policy.maximumEvidenceEntries, 'maximumEvidenceEntries', 1_000);
  assertPositiveInteger(policy.maximumMetadataEntries, 'maximumMetadataEntries', 256);
  assertPositiveInteger(policy.maximumMetadataDepth, 'maximumMetadataDepth', 16);
  assertPositiveInteger(policy.maximumSummaryLength, 'maximumSummaryLength', 2_000);
  assertPositiveInteger(policy.maximumTitleLength, 'maximumTitleLength', 1_000);
  assertPositiveInteger(policy.maximumLabelLength, 'maximumLabelLength', 1_000);
  assertPositiveInteger(policy.maximumTags, 'maximumTags', 256);
  assertBoolean(policy.freezeOutput, 'freezeOutput');
  return policy;
};

export const shouldBuildReportSection = (policy: ExecutionReportPolicy, sectionId: ExecutionReportSectionId): boolean =>
  policy.includeSections.includes(sectionId) && !policy.excludeSections.includes(sectionId);
