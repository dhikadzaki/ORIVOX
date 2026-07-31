import type { AiConfidenceReport } from '../confidence/index.js';
import type { AiEnrichedResult } from '../enrichment/index.js';
import type { ParserResult } from '../parser/index.js';
import type { PostflightSafetyResult, PreflightSafetyResult } from '../safety/index.js';
import type { AiExecutionReport, AiExecutionStatus } from './orchestrator.types.js';
import type { MutableAiExecutionContext } from './execution-context.js';

export const createExecutionReport = (details: {
  readonly context: MutableAiExecutionContext;
  readonly status: AiExecutionStatus;
  readonly completedAt: string;
  readonly parserResult?: ParserResult<unknown>;
  readonly preflight?: PreflightSafetyResult;
  readonly postflight?: PostflightSafetyResult;
  readonly enriched?: AiEnrichedResult;
  readonly confidence?: AiConfidenceReport;
}): AiExecutionReport => {
  const startedMs = Date.parse(details.context.startedAt);
  const completedMs = Date.parse(details.completedAt);
  return Object.freeze({
    executionId: details.context.executionId,
    mode: details.context.policy.mode,
    status: details.status,
    startedAt: details.context.startedAt,
    completedAt: details.completedAt,
    durationMs: Math.max(0, completedMs - startedMs),
    ...(details.context.providerId === undefined ? {} : { providerId: details.context.providerId }),
    ...(details.context.model === undefined ? {} : { model: details.context.model }),
    ...(details.context.templateId === undefined ? {} : { templateId: details.context.templateId }),
    ...(details.context.templateVersion === undefined ? {} : { templateVersion: details.context.templateVersion }),
    steps: Object.freeze([...details.context.steps]),
    warnings: Object.freeze([...details.context.warnings]),
    issues: Object.freeze([...details.context.issues]),
    fallbackActivated: details.context.fallbackActivated,
    ...(details.context.fallbackReason === undefined ? {} : { fallbackReason: details.context.fallbackReason }),
    cancellation: Object.freeze({ cancelled: details.context.cancelled }),
    timeout: Object.freeze({
      timedOut: details.context.timedOut,
      ...(details.context.policy.totalTimeoutMs === undefined ? {} : { timeoutMs: details.context.policy.totalTimeoutMs }),
    }),
    ...(details.parserResult === undefined ? {} : {
      parser: Object.freeze({
        success: details.parserResult.success,
        errorCount: details.parserResult.report.errors.length,
        warningCount: details.parserResult.report.warnings.length,
      }),
    }),
    ...(details.preflight === undefined && details.postflight === undefined ? {} : {
      safety: Object.freeze({
        ...(details.preflight === undefined ? {} : { preflightDisposition: details.preflight.disposition }),
        ...(details.postflight === undefined ? {} : {
          postflightDisposition: details.postflight.disposition,
          postflightGroundingStatus: details.postflight.grounding.status,
        }),
      }),
    }),
    ...(details.enriched === undefined ? {} : {
      enrichment: Object.freeze({
        mode: details.enriched.enrichmentMode,
        activeSuggestions: details.enriched.report.activeSuggestions,
        rejectedSuggestions: details.enriched.report.rejectedSuggestions,
      }),
    }),
    ...(details.confidence === undefined ? {} : {
      confidence: Object.freeze({
        overallScore: details.confidence.overallScore,
        overallLabel: details.confidence.overallLabel,
        scoredSuggestions: details.confidence.summary.scoredSuggestions,
      }),
    }),
    deterministicDataPreserved: true,
  });
};
