import { deepFreeze } from '../../../core/deep-freeze.js';
import { METRICS_SCHEMA_VERSION } from './metrics-status.js';
import { createValidationResult } from './metrics-validator.js';
import type { MetricsAvailabilitySummary, MetricsSafeMetadata, MetricsSnapshot, MetricsSourceSummary, MetricWarning, ExecutionMetrics, StageMetrics, ProviderMetrics, TokenMetrics, SafetyMetrics, ConfidenceMetrics, RetryMetrics, FallbackMetrics, MetricStatus, MetricCategory } from './metrics.types.js';

export const createMetricsSnapshot = (details: {
  readonly executionId: string;
  readonly status: MetricStatus;
  readonly availability: MetricsAvailabilitySummary;
  readonly execution: ExecutionMetrics;
  readonly stages: readonly StageMetrics[];
  readonly provider: ProviderMetrics;
  readonly tokens: TokenMetrics;
  readonly safety: SafetyMetrics;
  readonly confidence: ConfidenceMetrics;
  readonly retry: RetryMetrics;
  readonly fallback: FallbackMetrics;
  readonly warnings: readonly MetricWarning[];
  readonly checkedCategories: readonly MetricCategory[];
  readonly omittedCategories: readonly MetricCategory[];
  readonly invalidCategories: readonly MetricCategory[];
  readonly sourceSummary: MetricsSourceSummary;
  readonly metadata: MetricsSafeMetadata;
  readonly createdAt: string;
  readonly freezeOutput: boolean;
}): MetricsSnapshot => {
  const validation = createValidationResult({
    warnings: details.warnings,
    checkedCategories: details.checkedCategories,
    omittedCategories: details.omittedCategories,
    invalidCategories: details.invalidCategories,
  });
  const snapshot: MetricsSnapshot = {
    executionId: details.executionId,
    status: details.status,
    availability: details.availability,
    execution: details.execution,
    stages: details.freezeOutput ? Object.freeze([...details.stages]) : [...details.stages],
    provider: details.provider,
    tokens: details.tokens,
    safety: details.safety,
    confidence: details.confidence,
    retry: details.retry,
    fallback: details.fallback,
    warnings: details.freezeOutput ? Object.freeze([...details.warnings]) : [...details.warnings],
    validation,
    createdAt: details.createdAt,
    schemaVersion: METRICS_SCHEMA_VERSION,
    sourceSummary: details.sourceSummary,
    metadata: details.metadata,
  };
  return details.freezeOutput ? deepFreeze(snapshot) as MetricsSnapshot : snapshot;
};
