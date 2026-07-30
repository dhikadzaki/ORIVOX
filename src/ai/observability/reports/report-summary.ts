import type { DiagnosticsSnapshot } from '../diagnostics/index.js';
import type { MetricsSnapshot } from '../metrics/index.js';
import type { ExecutionOutcome, ExecutionReportDataCompleteness, ExecutionReportStatus, ExecutionReportSummary } from './report.types.js';

export const createExecutionReportSummary = (details: {
  readonly executionId: string;
  readonly outcome: ExecutionOutcome;
  readonly status: ExecutionReportStatus;
  readonly metrics: MetricsSnapshot;
  readonly diagnostics: DiagnosticsSnapshot;
  readonly executionDurationMs?: number;
  readonly recommendationCount: number;
  readonly warningCount: number;
  readonly dataCompleteness: ExecutionReportDataCompleteness;
  readonly valid: boolean;
}): ExecutionReportSummary => Object.freeze({
  executionId: details.executionId,
  executionOutcome: details.outcome,
  reportStatus: details.status,
  ...(details.executionDurationMs === undefined ? {} : { executionDurationMs: details.executionDurationMs }),
  stageCount: details.metrics.execution.totalStages,
  successfulStageCount: details.metrics.execution.completedStages + details.metrics.execution.completedWithWarningsStages,
  failedStageCount: details.metrics.execution.failedStages,
  skippedStageCount: details.metrics.execution.skippedStages,
  ...(details.metrics.retry.availability === 'unavailable' || details.metrics.retry.availability === 'omitted' ? {} : { retryCount: details.metrics.retry.retryCount }),
  fallbackUsed: details.metrics.fallback.activated || details.metrics.execution.fallbackActivated,
  ...(details.metrics.provider.providerId === undefined ? {} : { providerUsed: details.metrics.provider.providerId }),
  tokenUsageAvailable: details.metrics.tokens.availability === 'available' && details.metrics.tokens.totalTokens !== undefined,
  confidenceAvailable: details.metrics.confidence.availability === 'available' && (details.metrics.confidence.score !== undefined || details.metrics.confidence.confidenceScore !== undefined),
  diagnosticsStatus: details.diagnostics.status,
  ...(details.diagnostics.summary.highestSeverity === undefined ? {} : { highestSeverity: details.diagnostics.summary.highestSeverity }),
  totalDiagnostics: details.diagnostics.summary.total,
  recommendationCount: details.recommendationCount,
  warningCount: details.warningCount,
  dataCompleteness: details.dataCompleteness,
  valid: details.valid,
});
