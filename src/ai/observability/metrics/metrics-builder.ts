import type { ObservabilityEvent } from '../events/index.js';
import { type TimelineSnapshot } from '../timeline/index.js';
import { buildConfidenceMetrics } from './confidence-metrics.js';
import { buildExecutionMetrics } from './execution-metrics.js';
import { buildFallbackMetrics } from './fallback-metrics.js';
import { MetricsError, toMetricsError } from './metrics-errors.js';
import { buildProviderMetrics } from './provider-metrics.js';
import { buildRetryMetrics } from './retry-metrics.js';
import { buildSafetyMetrics } from './safety-metrics.js';
import { buildStageMetrics } from './stage-metrics.js';
import { buildValidatedTokenMetrics } from './token-metrics.js';
import { resolveMetricsPolicy } from './metrics-policy.js';
import { createMetricsSnapshot } from './metrics-snapshot.js';
import { metricStatusFromValidity } from './metrics-status.js';
import { createMetricWarning, trimMetricWarnings, validateMetricsInputs } from './metrics-validator.js';
import { sanitizeMetricsMetadata } from './metrics-sanitizer.js';
import { normalizeMetricsBuildInput, selectExecutionEvents } from './metrics-source.js';
import type { ConfidenceMetrics, FallbackMetrics, MetricCategory, MetricsAvailabilitySummary, MetricWarning, MetricsBuildInput, MetricsBuildOptions, MetricsBuildResult, MetricsBuilder, ProviderMetrics, RetryMetrics, SafetyMetrics, StageMetrics, TokenMetrics } from './metrics.types.js';

const nowIso = (): string => new Date().toISOString();

const categories: readonly MetricCategory[] = Object.freeze(['execution', 'stage', 'provider', 'token', 'safety', 'confidence', 'retry', 'fallback']);

const omittedWarning = (executionId: string, category: MetricCategory): MetricWarning => createMetricWarning({
  code: 'METRICS_CATEGORY_OMITTED',
  message: `Metrics category '${category}' was omitted by policy.`,
  executionId,
  category,
});

const omittedProvider = (): ProviderMetrics => Object.freeze({ availability: 'omitted', resolved: false, executed: false, retryCount: 0, timedOut: false, failed: false, warningCount: 0, success: false, status: 'unavailable', metadata: Object.freeze({}) });
const omittedToken = (): TokenMetrics => Object.freeze({ availability: 'omitted', providerReported: false, consistency: 'not-applicable', metadata: Object.freeze({}) });
const omittedSafety = (): SafetyMetrics => Object.freeze({ availability: 'omitted', preflightExecuted: false, postflightExecuted: false, warningCount: 0, reviewRequiredCount: 0, rejectionCount: 0, rejected: false, summary: Object.freeze({}) });
const omittedConfidence = (): ConfidenceMetrics => Object.freeze({ availability: 'omitted', factorCount: 0, overrideCount: 0, capApplied: false, explanationAvailable: false, warningCount: 0, summary: Object.freeze({}) });
const omittedRetry = (): RetryMetrics => Object.freeze({ availability: 'omitted', totalRetryCount: 0, providerRetryCount: 0, parserRecoveryCount: 0, successfulRetryCount: 0, failedRetryCount: 0, retryExhausted: false, retryableFailureObserved: false, providerRetries: 0, parserRecoveries: 0, retryCount: 0, retrySuccess: false, retryFailure: false, summary: Object.freeze({}) });
const omittedFallback = (): FallbackMetrics => Object.freeze({ availability: 'omitted', activated: false, activationCount: 0, completedAfterFallback: false, warningCount: 0, summary: Object.freeze({}) });

const addOmission = (warnings: MetricWarning[], omittedCategories: MetricCategory[], executionId: string, category: MetricCategory): void => {
  omittedCategories.push(category);
  warnings.push(omittedWarning(executionId, category));
};

const sourceInconsistencyChecks = (details: { timeline: TimelineSnapshot; events?: readonly ObservabilityEvent[]; warnings: MetricWarning[]; mode: 'reject' | 'warn' | 'omit' }): void => {
  const providerStageDuration = details.timeline.stages.find((stage) => stage.stageId === 'execute-provider')?.durationMs;
  const providerDuration = details.events?.find((event) => event.name === 'ai.provider.completed')?.payload.durationMs;
  if (typeof providerDuration === 'number' && providerStageDuration !== undefined && providerDuration !== providerStageDuration) {
    const warning = createMetricWarning({
      code: 'METRICS_PROVIDER_LATENCY_INCONSISTENT',
      message: 'Provider event duration differs from provider stage duration; provider event latency is preserved separately.',
      executionId: details.timeline.executionId,
      category: 'provider',
      metadata: { providerDuration, providerStageDuration },
    });
    if (details.mode === 'reject') throw new MetricsError({ code: 'METRICS_SOURCE_INCONSISTENT', message: warning.message, executionId: details.timeline.executionId, category: 'provider', metadata: warning.metadata });
    if (details.mode === 'warn') details.warnings.push(warning);
  }
};

export class DefaultMetricsBuilder implements MetricsBuilder {
  build(input: MetricsBuildInput): MetricsBuildResult;
  build(timeline: TimelineSnapshot, options?: MetricsBuildOptions): MetricsBuildResult;
  build(input: MetricsBuildInput | TimelineSnapshot, options: MetricsBuildOptions = {}): MetricsBuildResult {
    const normalized = normalizeMetricsBuildInput(input, options);
    const policy = resolveMetricsPolicy(normalized.policy);
    try {
      const timeline = normalized.timeline;
      if (timeline === undefined || typeof timeline !== 'object') {
        throw new MetricsError({ code: 'METRICS_TIMELINE_REQUIRED', message: 'Metrics build requires a timeline snapshot.' });
      }
      const warnings: MetricWarning[] = [];
      const omittedCategories: MetricCategory[] = [];
      const invalidCategories: MetricCategory[] = [];
      const eventInput = normalized.events;
      const selected = selectExecutionEvents(timeline, eventInput);
      const selectedEvents = selected.selectedEvents;
      validateMetricsInputs({
        executionId: timeline.executionId,
        timelineValid: timeline.validation.valid && timeline.status !== 'incomplete',
        eventCount: eventInput?.length ?? 0,
        stageCount: timeline.stages.length,
        eventExecutionMismatch: selected.mismatch,
        policy,
        warnings,
      });
      if (selectedEvents === undefined) {
        warnings.push(createMetricWarning({
          code: 'METRICS_EVENT_UNAVAILABLE',
          message: 'Metrics were built without source events; token and extended provider details may be unavailable.',
          executionId: timeline.executionId,
        }));
      }
      sourceInconsistencyChecks({ timeline, events: selectedEvents, warnings, mode: policy.inconsistentSourceMode });
      const execution = buildExecutionMetrics(timeline);
      let stages: readonly StageMetrics[] = [];
      if (policy.includeStageMetrics) stages = buildStageMetrics(timeline);
      else addOmission(warnings, omittedCategories, timeline.executionId, 'stage');

      let provider: ProviderMetrics = omittedProvider();
      if (policy.includeProviderMetrics) provider = buildProviderMetrics(timeline, selectedEvents);
      else addOmission(warnings, omittedCategories, timeline.executionId, 'provider');

      let tokens: TokenMetrics = omittedToken();
      if (policy.includeTokenMetrics) tokens = buildValidatedTokenMetrics({ events: selectedEvents, providerExecuted: provider.executed, executionId: timeline.executionId, policy, warnings });
      else addOmission(warnings, omittedCategories, timeline.executionId, 'token');

      let safety: SafetyMetrics = omittedSafety();
      if (policy.includeSafetyMetrics) safety = buildSafetyMetrics(timeline);
      else addOmission(warnings, omittedCategories, timeline.executionId, 'safety');

      let confidence: ConfidenceMetrics = omittedConfidence();
      if (policy.includeConfidenceMetrics) confidence = buildConfidenceMetrics(timeline, selectedEvents);
      else addOmission(warnings, omittedCategories, timeline.executionId, 'confidence');

      let retry: RetryMetrics = omittedRetry();
      if (policy.includeRetryMetrics) retry = buildRetryMetrics(timeline, selectedEvents);
      else addOmission(warnings, omittedCategories, timeline.executionId, 'retry');

      let fallback: FallbackMetrics = omittedFallback();
      if (policy.includeFallbackMetrics) fallback = buildFallbackMetrics(timeline, selectedEvents);
      else addOmission(warnings, omittedCategories, timeline.executionId, 'fallback');

      if (tokens.availability === 'unavailable') {
        warnings.push(createMetricWarning({
          code: 'METRICS_TOKEN_USAGE_UNAVAILABLE',
          message: 'Provider token usage is unavailable; no zero token values were fabricated.',
          executionId: timeline.executionId,
          category: 'token',
        }));
      }
      if (provider.status === 'unavailable') {
        warnings.push(createMetricWarning({
          code: 'METRICS_PROVIDER_UNAVAILABLE',
          message: 'Provider metrics are unavailable for this execution.',
          executionId: timeline.executionId,
          category: 'provider',
        }));
      }
      if (confidence.availability === 'available' && confidence.score !== undefined && (confidence.score < 0 || confidence.score > 1)) {
        invalidCategories.push('confidence');
        warnings.push(createMetricWarning({ code: 'METRICS_CONFIDENCE_INVALID', message: 'Confidence score is outside the repository confidence range.', executionId: timeline.executionId, category: 'confidence' }));
      }
      if (execution.totalStages !== stages.length && policy.includeStageMetrics) {
        warnings.push(createMetricWarning({ code: 'METRICS_STAGE_COUNT_INCONSISTENT', message: 'Execution stage count differs from normalized stage metric count.', executionId: timeline.executionId, category: 'stage' }));
      }
      const trimmedWarnings = trimMetricWarnings(warnings, policy);
      const availability: MetricsAvailabilitySummary = Object.freeze({
        execution: execution.availability,
        stage: policy.includeStageMetrics ? 'available' : 'omitted',
        provider: provider.availability,
        token: tokens.availability,
        safety: safety.availability,
        confidence: confidence.availability,
        retry: retry.availability,
        fallback: fallback.availability,
      });
      const partial = trimmedWarnings.length > 0 || Object.values(availability).some((value) => value === 'unavailable' || value === 'omitted');
      const status = metricStatusFromValidity(timeline.validation.valid && (policy.allowPartialMetrics || trimmedWarnings.length === 0) && invalidCategories.length === 0, partial, trimmedWarnings.length);
      const snapshot = createMetricsSnapshot({
        executionId: timeline.executionId,
        status,
        availability,
        execution,
        stages,
        provider,
        tokens,
        safety,
        confidence,
        retry,
        fallback,
        warnings: trimmedWarnings,
        checkedCategories: categories.filter((category) => !omittedCategories.includes(category)),
        omittedCategories,
        invalidCategories,
        sourceSummary: Object.freeze({
          timelineSchemaVersion: timeline.schemaVersion,
          timelineEventCount: timeline.eventCount,
          timelineStageCount: timeline.stageCount,
          sourceEventCount: selectedEvents?.length ?? 0,
          timelineValid: timeline.validation.valid,
          eventSourceProvided: selectedEvents !== undefined,
        }),
        metadata: sanitizeMetricsMetadata(normalized.metadata, policy),
        createdAt: normalized.createdAt ?? nowIso(),
        freezeOutput: policy.freezeOutput,
      });
      return Object.freeze({ metrics: snapshot, validation: snapshot.validation, warnings: snapshot.warnings });
    } catch (error) {
      throw toMetricsError(error, {
        code: error instanceof MetricsError ? error.code : 'METRICS_BUILD_FAILED',
        message: error instanceof Error ? error.message : 'Metrics build failed.',
        executionId: normalized.timeline?.executionId,
      });
    }
  }
}

export const createMetricsBuilder = (): MetricsBuilder => new DefaultMetricsBuilder();
