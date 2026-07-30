import type { ExecutionOutcome, ExecutionReportDataCompleteness, ExecutionReportSectionId, ExecutionReportStatus, ExecutionReportSourceSummary } from './report.types.js';
import type { ExecutionTimelineStatus } from '../timeline/index.js';

export const REPORT_SCHEMA_VERSION = '1.0';
export const REPORT_VERSION = '1.0';

export const REPORT_SECTION_ORDER: readonly ExecutionReportSectionId[] = Object.freeze([
  'overview',
  'lifecycle',
  'timeline',
  'stages',
  'metrics',
  'provider',
  'tokens',
  'safety',
  'confidence',
  'retries',
  'fallback',
  'diagnostics',
  'recommendations',
  'warnings',
  'validation',
  'metadata',
]);

export const MANDATORY_REPORT_SECTIONS: readonly ExecutionReportSectionId[] = Object.freeze([
  'overview',
  'lifecycle',
  'metrics',
  'diagnostics',
  'warnings',
  'validation',
  'metadata',
]);

export const REPORT_SECTION_TITLES: Readonly<Record<ExecutionReportSectionId, string>> = Object.freeze({
  overview: 'Overview',
  lifecycle: 'Lifecycle',
  timeline: 'Timeline',
  stages: 'Stages',
  metrics: 'Metrics',
  provider: 'Provider',
  tokens: 'Tokens',
  safety: 'Safety',
  confidence: 'Confidence',
  retries: 'Retries',
  fallback: 'Fallback',
  diagnostics: 'Diagnostics',
  recommendations: 'Recommendations',
  warnings: 'Warnings',
  validation: 'Validation',
  metadata: 'Metadata',
});

export const isReportSectionId = (value: unknown): value is ExecutionReportSectionId =>
  typeof value === 'string' && (REPORT_SECTION_ORDER as readonly string[]).includes(value);

export const reportSectionOrderOf = (sectionId: ExecutionReportSectionId): number => REPORT_SECTION_ORDER.indexOf(sectionId) + 1;

export const executionOutcomeFromTimelineStatus = (status: ExecutionTimelineStatus): ExecutionOutcome => {
  if (status === 'completed' || status === 'completed-with-warnings') return 'succeeded';
  if (status === 'fallback-completed') return 'degraded';
  if (status === 'failed' || status === 'invalid') return 'failed';
  if (status === 'cancelled') return 'cancelled';
  if (status === 'timed-out') return 'timed-out';
  if (status === 'incomplete' || status === 'running' || status === 'pending') return 'incomplete';
  return 'unknown';
};

export const reportStatusFromSourceSummary = (
  sourceSummary: ExecutionReportSourceSummary,
  valid: boolean,
  unavailableMandatory = false
): ExecutionReportStatus => {
  if (unavailableMandatory) return 'unavailable';
  if (!valid || sourceSummary.sourceConsistency !== 'consistent') return 'invalid';
  if (sourceSummary.sourcePartial) return 'partial';
  return 'complete';
};

export const dataCompletenessFromSourceSummary = (sourceSummary: ExecutionReportSourceSummary): ExecutionReportDataCompleteness => {
  if (sourceSummary.sourceConsistency === 'mismatch' || sourceSummary.sourceConsistency === 'invalid') return 'invalid';
  if (sourceSummary.sourceConsistency === 'unavailable') return 'unavailable';
  return sourceSummary.sourcePartial ? 'partial' : 'complete';
};
