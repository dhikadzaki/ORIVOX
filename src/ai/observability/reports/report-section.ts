import { REPORT_SECTION_TITLES, reportSectionOrderOf } from './report-status.js';
import type { ExecutionReportAvailability, ExecutionReportSection, ExecutionReportSectionData, ExecutionReportSectionId, ExecutionReportSectionStatus, ExecutionReportSourceReference, ExecutionReportWarning, ReportSafeMetadata } from './report.types.js';

const availabilityForStatus = (status: ExecutionReportSectionStatus, available: boolean): ExecutionReportAvailability => {
  if (status === 'invalid') return 'invalid';
  if (status === 'partial') return 'partial';
  if (status === 'unavailable') return 'unavailable';
  if (status === 'not-applicable') return 'not-applicable';
  if (status === 'omitted') return 'omitted';
  return available ? 'available' : 'unavailable';
};

const sourceReferenceKey = (reference: ExecutionReportSourceReference): string => [
  reference.source,
  reference.executionId,
  reference.schemaVersion ?? '',
  reference.path ?? '',
].join('|');

const deduplicateSourceReferences = (references: readonly ExecutionReportSourceReference[]): readonly ExecutionReportSourceReference[] => {
  const seen = new Set<string>();
  const deduplicated: ExecutionReportSourceReference[] = [];
  for (const reference of references) {
    const key = sourceReferenceKey(reference);
    if (seen.has(key)) continue;
    seen.add(key);
    deduplicated.push(reference);
  }
  return Object.freeze(deduplicated);
};

export const createReportSection = <TData extends ExecutionReportSectionData>(details: {
  readonly id: ExecutionReportSectionId;
  readonly status: ExecutionReportSectionStatus;
  readonly availability?: ExecutionReportAvailability;
  readonly available: boolean;
  readonly summary: string;
  readonly data: TData;
  readonly warnings?: readonly ExecutionReportWarning[];
  readonly sourceReferences?: readonly ExecutionReportSourceReference[];
  readonly metadata?: ReportSafeMetadata;
}): ExecutionReportSection<TData> => Object.freeze({
  id: details.id,
  title: REPORT_SECTION_TITLES[details.id],
  status: details.status,
  order: reportSectionOrderOf(details.id),
  availability: details.availability ?? availabilityForStatus(details.status, details.available),
  available: details.available,
  summary: details.summary,
  data: Object.freeze({ ...details.data }) as TData,
  warnings: Object.freeze([...(details.warnings ?? [])]),
  sourceReferences: deduplicateSourceReferences(details.sourceReferences ?? []),
  metadata: Object.freeze({ ...(details.metadata ?? {}) }),
});

export const createUnavailableReportSection = (details: {
  readonly id: ExecutionReportSectionId;
  readonly summary: string;
  readonly warnings?: readonly ExecutionReportWarning[];
  readonly sourceReferences?: readonly ExecutionReportSourceReference[];
}): ExecutionReportSection => createReportSection({
  id: details.id,
  status: 'unavailable',
  available: false,
  summary: details.summary,
  data: Object.freeze({ availability: 'unavailable' }),
  warnings: details.warnings,
  sourceReferences: details.sourceReferences,
});

export const createOmittedReportSection = (details: {
  readonly id: ExecutionReportSectionId;
  readonly summary?: string;
}): ExecutionReportSection => createReportSection({
  id: details.id,
  status: 'omitted',
  available: false,
  summary: details.summary ?? 'Section omitted by report policy.',
  data: Object.freeze({ availability: 'omitted' }),
});

export const orderReportSections = (sections: readonly ExecutionReportSection[]): readonly ExecutionReportSection[] =>
  Object.freeze([...sections].sort((left, right) => left.order - right.order));
