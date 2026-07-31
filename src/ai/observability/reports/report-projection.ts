import { ExecutionReportError } from './report-errors.js';
import { MANDATORY_REPORT_SECTIONS, REPORT_SECTION_ORDER } from './report-status.js';
import { createReportWarning } from './report-warnings.js';
import type { DiagnosticSeverity } from '../diagnostics/index.js';
import type { MetricAvailability } from '../metrics/index.js';
import type { ExecutionReportAvailability, ExecutionReportPolicy, ExecutionReportSection, ExecutionReportSectionStatus, ExecutionReportWarning, ProjectedDiagnosticFinding, ProjectedRecommendation, StageReport } from './report.types.js';

const severityRank: Readonly<Record<DiagnosticSeverity, number>> = Object.freeze({ info: 0, warning: 1, error: 2, critical: 3 });
const priorityRank: Readonly<Record<ProjectedRecommendation['priority'], number>> = Object.freeze({ low: 0, medium: 1, high: 2, urgent: 3 });

export const reportAvailabilityFromMetricAvailability = (availability: MetricAvailability, partial = false): ExecutionReportAvailability => {
  if (availability === 'available' && partial) return 'partial';
  return availability;
};

export const reportStatusFromAvailability = (availability: ExecutionReportAvailability, valid = true): ExecutionReportSectionStatus => {
  if (!valid || availability === 'invalid') return 'invalid';
  if (availability === 'partial') return 'partial';
  if (availability === 'unavailable') return 'unavailable';
  if (availability === 'omitted') return 'omitted';
  if (availability === 'not-applicable') return 'not-applicable';
  return 'complete';
};

export const pushReportLimitWarning = (details: {
  readonly policy: ExecutionReportPolicy;
  readonly warnings: ExecutionReportWarning[];
  readonly code: ExecutionReportWarning['code'];
  readonly message: string;
  readonly sectionId?: ExecutionReportWarning['sectionId'];
  readonly metadata?: ExecutionReportWarning['metadata'];
}): void => {
  if (details.policy.limitExceededMode === 'reject') {
    throw new ExecutionReportError({
      code: 'REPORT_LIMIT_EXCEEDED',
      message: details.message,
      sectionId: details.sectionId,
      metadata: details.metadata,
    });
  }
  if (details.policy.limitExceededMode === 'warn') {
    details.warnings.push(createReportWarning({
      code: details.code,
      source: 'report-builder',
      message: details.message,
      ...(details.sectionId === undefined ? {} : { sectionId: details.sectionId }),
      ...(details.metadata === undefined ? {} : { metadata: details.metadata }),
    }));
  }
};

const diagnosticKey = (finding: ProjectedDiagnosticFinding): string => finding.fingerprint || [
  finding.diagnosticId,
  finding.ruleId,
  finding.category,
  finding.stageId ?? '',
  finding.providerId ?? '',
].join('|');

const mergeDiagnosticFindings = (left: ProjectedDiagnosticFinding, right: ProjectedDiagnosticFinding, policy: ExecutionReportPolicy): ProjectedDiagnosticFinding => {
  const winner = severityRank[right.severity] > severityRank[left.severity] ? right : left;
  return Object.freeze({
    ...winner,
    evidence: Object.freeze([...left.evidence, ...right.evidence].slice(0, policy.maximumEvidenceEntries)),
    recommendations: Object.freeze([...left.recommendations, ...right.recommendations].slice(0, policy.maximumRecommendations)),
  });
};

export const deduplicateProjectedFindings = (details: {
  readonly findings: readonly ProjectedDiagnosticFinding[];
  readonly policy: ExecutionReportPolicy;
  readonly warnings: ExecutionReportWarning[];
}): readonly ProjectedDiagnosticFinding[] => {
  const byKey = new Map<string, ProjectedDiagnosticFinding>();
  for (const finding of details.findings) {
    const key = diagnosticKey(finding);
    const previous = byKey.get(key);
    if (previous === undefined) {
      byKey.set(key, finding);
      continue;
    }
    if (details.policy.deduplicationMode === 'reject') {
      throw new ExecutionReportError({ code: 'REPORT_SECTION_INVALID', message: `Duplicate diagnostic projection '${key}'.`, sectionId: 'diagnostics' });
    }
    details.warnings.push(createReportWarning({
      code: 'REPORT_DIAGNOSTIC_OMITTED',
      source: 'report-builder',
      sectionId: 'diagnostics',
      message: `Duplicate diagnostic projection '${finding.diagnosticId}' was deduplicated.`,
      category: finding.category,
      ruleId: finding.ruleId,
    }));
    if (details.policy.deduplicationMode === 'keep-first') continue;
    if (details.policy.deduplicationMode === 'merge-safe') {
      byKey.set(key, mergeDiagnosticFindings(previous, finding, details.policy));
      continue;
    }
    byKey.set(key, severityRank[finding.severity] > severityRank[previous.severity] ? finding : previous);
  }
  return Object.freeze([...byKey.values()]);
};

const recommendationKey = (recommendation: ProjectedRecommendation): string => [
  recommendation.code,
  recommendation.relatedRuleId,
  recommendation.category,
  recommendation.stageId ?? '',
  recommendation.providerId ?? '',
].join('|');

export const deduplicateProjectedRecommendations = (details: {
  readonly recommendations: readonly ProjectedRecommendation[];
  readonly policy: ExecutionReportPolicy;
  readonly warnings: ExecutionReportWarning[];
}): readonly ProjectedRecommendation[] => {
  const byKey = new Map<string, ProjectedRecommendation>();
  for (const recommendation of details.recommendations) {
    const key = recommendationKey(recommendation);
    const previous = byKey.get(key);
    if (previous === undefined) {
      byKey.set(key, recommendation);
      continue;
    }
    if (details.policy.deduplicationMode === 'reject') {
      throw new ExecutionReportError({ code: 'REPORT_SECTION_INVALID', message: `Duplicate recommendation projection '${key}'.`, sectionId: 'recommendations' });
    }
    details.warnings.push(createReportWarning({
      code: 'REPORT_RECOMMENDATION_OMITTED',
      source: 'report-builder',
      sectionId: 'recommendations',
      message: `Duplicate recommendation '${recommendation.code}' was deduplicated.`,
      category: recommendation.category,
      ruleId: recommendation.relatedRuleId,
    }));
    if (details.policy.deduplicationMode === 'keep-first' || details.policy.deduplicationMode === 'merge-safe') continue;
    byKey.set(key, priorityRank[recommendation.priority] > priorityRank[previous.priority] ? recommendation : previous);
  }
  return Object.freeze([...byKey.values()]);
};

const stageReportKey = (stage: StageReport): string => `${stage.stageId}:${stage.occurrence}`;

export const deduplicateStageReports = (details: {
  readonly stages: readonly StageReport[];
  readonly policy: ExecutionReportPolicy;
  readonly warnings: ExecutionReportWarning[];
}): readonly StageReport[] => {
  const byKey = new Map<string, StageReport>();
  for (const stage of details.stages) {
    const key = stageReportKey(stage);
    const previous = byKey.get(key);
    if (previous === undefined) {
      byKey.set(key, stage);
      continue;
    }
    if (details.policy.deduplicationMode === 'reject') {
      throw new ExecutionReportError({ code: 'REPORT_SECTION_INVALID', message: `Duplicate stage report '${key}'.`, sectionId: 'stages' });
    }
    if (details.policy.deduplicationMode === 'keep-first') continue;
    const highest = previous.highestSeverity === undefined || (stage.highestSeverity !== undefined && severityRank[stage.highestSeverity] > severityRank[previous.highestSeverity]) ? stage.highestSeverity : previous.highestSeverity;
    byKey.set(key, Object.freeze({
      ...previous,
      warningCount: Math.max(previous.warningCount, stage.warningCount),
      diagnosticsCount: Math.max(previous.diagnosticsCount, stage.diagnosticsCount),
      ...(highest === undefined ? {} : { highestSeverity: highest }),
      fallbackRelated: previous.fallbackRelated || stage.fallbackRelated,
      summary: previous.summary,
    }));
  }
  return Object.freeze([...byKey.values()]);
};

export const truncateReportSummary = (summary: string, policy: ExecutionReportPolicy): string =>
  summary.length > policy.maximumSummaryLength ? summary.slice(0, policy.maximumSummaryLength) : summary;

export const limitReportSections = (details: {
  readonly sections: readonly ExecutionReportSection[];
  readonly policy: ExecutionReportPolicy;
  readonly warnings: ExecutionReportWarning[];
}): readonly ExecutionReportSection[] => {
  const ordered = [...details.sections].sort((left, right) => left.order - right.order);
  const normalized = ordered.map((section) => Object.freeze({ ...section, summary: truncateReportSummary(section.summary, details.policy) }));
  if (normalized.length <= details.policy.maximumSections) return Object.freeze(normalized);
  pushReportLimitWarning({
    policy: details.policy,
    warnings: details.warnings,
    code: 'REPORT_LIMIT_REACHED',
    message: 'Report section limit reached; optional sections were omitted from report details.',
    metadata: { maximumSections: details.policy.maximumSections },
  });
  const mandatory = normalized.filter((section) => MANDATORY_REPORT_SECTIONS.includes(section.id));
  const optionalCapacity = Math.max(0, details.policy.maximumSections - mandatory.length);
  const optional = normalized.filter((section) => !MANDATORY_REPORT_SECTIONS.includes(section.id)).slice(0, optionalCapacity);
  const selected = [...mandatory, ...optional].sort((left, right) => REPORT_SECTION_ORDER.indexOf(left.id) - REPORT_SECTION_ORDER.indexOf(right.id));
  return Object.freeze(selected);
};
