import type { DiagnosticWarning } from '../diagnostics/index.js';
import type { MetricWarning } from '../metrics/index.js';
import type { TimelineWarning } from '../timeline/index.js';
import { ExecutionReportError } from './report-errors.js';
import { DEFAULT_REPORT_POLICY } from './report-policy.js';
import { sanitizeOptionalReportText, sanitizeReportSafeMetadata, sanitizeReportText } from './report-source.js';
import type { ExecutionReportDeduplicationMode, ExecutionReportWarning, ExecutionReportWarningSource, ReportSafeMetadata } from './report.types.js';

export const createReportWarning = (warning: ExecutionReportWarning): ExecutionReportWarning => {
  const category = sanitizeOptionalReportText(warning.category, 120);
  const stageId = sanitizeOptionalReportText(warning.stageId, 160);
  const ruleId = sanitizeOptionalReportText(warning.ruleId, 160);
  const metadata = sanitizeReportSafeMetadata(warning.metadata, DEFAULT_REPORT_POLICY);
  return Object.freeze({
    code: sanitizeReportText(warning.code, 120, 'REPORT_VALIDATION_WARNING'),
    source: warning.source,
    message: sanitizeReportText(warning.message, 512, 'Report warning was sanitized.'),
    ...(warning.sectionId === undefined ? {} : { sectionId: warning.sectionId }),
    ...(category === undefined ? {} : { category }),
    ...(stageId === undefined ? {} : { stageId }),
    ...(ruleId === undefined ? {} : { ruleId }),
    ...(metadata === undefined ? {} : { metadata }),
  });
};

const metadataFromUnknown = (metadata: ReportSafeMetadata | undefined): ReportSafeMetadata | undefined =>
  metadata === undefined ? undefined : Object.freeze({ ...metadata });

export const warningFromTimeline = (warning: TimelineWarning): ExecutionReportWarning => createReportWarning({
  code: warning.code,
  source: 'timeline',
  message: warning.message,
  ...(warning.stageId === undefined ? {} : { stageId: warning.stageId }),
  ...(warning.metadata === undefined ? {} : { metadata: metadataFromUnknown(warning.metadata) }),
});

export const warningFromMetrics = (warning: MetricWarning): ExecutionReportWarning => createReportWarning({
  code: warning.code,
  source: 'metrics',
  message: warning.message,
  ...(warning.category === undefined ? {} : { category: warning.category }),
  ...(warning.stageId === undefined ? {} : { stageId: warning.stageId }),
  ...(warning.metadata === undefined ? {} : { metadata: metadataFromUnknown(warning.metadata) }),
});

export const warningFromDiagnostics = (warning: DiagnosticWarning): ExecutionReportWarning => createReportWarning({
  code: warning.code,
  source: 'diagnostics',
  message: warning.message,
  ...(warning.category === undefined ? {} : { category: warning.category }),
  ...(warning.ruleId === undefined ? {} : { ruleId: warning.ruleId }),
  ...(warning.metadata === undefined ? {} : { metadata: metadataFromUnknown(warning.metadata) }),
});

const warningKey = (warning: ExecutionReportWarning): string => [
  warning.source,
  warning.code,
  warning.sectionId ?? '',
  warning.category ?? '',
  warning.stageId ?? '',
  warning.ruleId ?? '',
  warning.message,
].join('|');

export const deduplicateReportWarnings = (warnings: readonly ExecutionReportWarning[], mode: ExecutionReportDeduplicationMode = 'keep-first'): readonly ExecutionReportWarning[] => {
  const seen = new Set<string>();
  const deduplicated: ExecutionReportWarning[] = [];
  for (const warning of warnings) {
    const key = warningKey(warning);
    if (seen.has(key)) {
      if (mode === 'reject') {
        throw new ExecutionReportError({ code: 'REPORT_SECTION_INVALID', message: `Duplicate report warning '${key}'.`, sectionId: warning.sectionId, metadata: warning.metadata });
      }
      if (mode === 'merge-safe') {
        const index = deduplicated.findIndex((item) => warningKey(item) === key);
        if (index >= 0) {
          deduplicated[index] = Object.freeze({
            ...deduplicated[index],
            metadata: Object.freeze({ ...(deduplicated[index]?.metadata ?? {}), ...(warning.metadata ?? {}) }),
          });
        }
      }
      continue;
    }
    seen.add(key);
    deduplicated.push(warning);
  }
  return Object.freeze(deduplicated);
};

export const collectReportSourceWarnings = (details: {
  readonly timelineWarnings: readonly TimelineWarning[];
  readonly metricsWarnings: readonly MetricWarning[];
  readonly diagnosticWarnings: readonly DiagnosticWarning[];
  readonly builderWarnings?: readonly ExecutionReportWarning[];
  readonly validatorWarnings?: readonly ExecutionReportWarning[];
  readonly maximumWarnings: number;
  readonly deduplicationMode?: ExecutionReportDeduplicationMode;
}): readonly ExecutionReportWarning[] => {
  const deduplicated = deduplicateReportWarnings([
    ...details.timelineWarnings.map(warningFromTimeline),
    ...details.metricsWarnings.map(warningFromMetrics),
    ...details.diagnosticWarnings.map(warningFromDiagnostics),
    ...(details.builderWarnings ?? []),
    ...(details.validatorWarnings ?? []),
  ], details.deduplicationMode);
  if (deduplicated.length <= details.maximumWarnings) return deduplicated;
  const limitWarning = createReportWarning({
    code: 'REPORT_WARNING_OMITTED',
    source: 'report-builder',
    sectionId: 'warnings',
    message: 'Report warning limit reached; additional warnings were omitted from report details.',
    metadata: { maximumWarnings: details.maximumWarnings },
  });
  return Object.freeze([...deduplicated.slice(0, Math.max(0, details.maximumWarnings - 1)), limitWarning]);
};

export const warningForSource = (source: ExecutionReportWarningSource, code: string, message: string, metadata?: ReportSafeMetadata): ExecutionReportWarning => createReportWarning({
  code,
  source,
  message,
  ...(metadata === undefined ? {} : { metadata }),
});
