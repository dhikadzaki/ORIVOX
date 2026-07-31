import { deepFreeze } from '../../../core/deep-freeze.js';
import type { ExecutionOutcome, ExecutionReportMetadata, ExecutionReportSection, ExecutionReportSnapshot, ExecutionReportSourceSummary, ExecutionReportStatus, ExecutionReportSummary, ExecutionReportValidationResult, ExecutionReportWarning } from './report.types.js';

export const createExecutionReportSnapshot = (details: {
  readonly schemaVersion: string;
  readonly reportVersion: string;
  readonly reportId: string;
  readonly executionId: string;
  readonly title: string;
  readonly label?: string;
  readonly createdAt: string;
  readonly status: ExecutionReportStatus;
  readonly outcome: ExecutionOutcome;
  readonly summary: ExecutionReportSummary;
  readonly sections: readonly ExecutionReportSection[];
  readonly sourceSummary: ExecutionReportSourceSummary;
  readonly warnings: readonly ExecutionReportWarning[];
  readonly validation: ExecutionReportValidationResult;
  readonly metadata: ExecutionReportMetadata;
  readonly freezeOutput: boolean;
}): ExecutionReportSnapshot => {
  const snapshot: ExecutionReportSnapshot = {
    schemaVersion: details.schemaVersion,
    reportVersion: details.reportVersion,
    reportId: details.reportId,
    executionId: details.executionId,
    title: details.title,
    ...(details.label === undefined ? {} : { label: details.label }),
    createdAt: details.createdAt,
    status: details.status,
    outcome: details.outcome,
    summary: details.summary,
    sections: Object.freeze([...details.sections]),
    sourceSummary: details.sourceSummary,
    warnings: Object.freeze([...details.warnings]),
    validation: details.validation,
    metadata: details.metadata,
  };
  return details.freezeOutput ? deepFreeze(snapshot) as ExecutionReportSnapshot : Object.freeze(snapshot);
};
