import type { MetricAvailability, MetricCategory, MetricsSnapshot, StageMetrics } from './metrics.types.js';

export const getMetricStatus = (metrics: MetricsSnapshot): string => metrics.status;

export const getExecutionMetrics = (metrics: MetricsSnapshot) => metrics.execution;

export const getStageMetrics = (metrics: MetricsSnapshot): readonly StageMetrics[] => metrics.stages;

export const getStageMetricById = (metrics: MetricsSnapshot, stageId: string, occurrence?: number): StageMetrics | undefined =>
  metrics.stages.find((stage) => stage.stageId === stageId && (occurrence === undefined || stage.occurrence === occurrence));

export const getFailedStageMetrics = (metrics: MetricsSnapshot): readonly StageMetrics[] =>
  Object.freeze(metrics.stages.filter((stage) => stage.failureCount > 0 || stage.status === 'failed' || stage.status === 'cancelled' || stage.status === 'timed-out'));

export const getSkippedStageMetrics = (metrics: MetricsSnapshot): readonly StageMetrics[] =>
  Object.freeze(metrics.stages.filter((stage) => stage.skipped));

export const getSlowestStageMetric = (metrics: MetricsSnapshot): StageMetrics | undefined =>
  metrics.stages.reduce<StageMetrics | undefined>((slowest, stage) => {
    if (stage.durationMs === undefined) return slowest;
    if (slowest?.durationMs === undefined) return stage;
    return stage.durationMs > slowest.durationMs ? stage : slowest;
  }, undefined);

export const hasFallback = (metrics: MetricsSnapshot): boolean => metrics.fallback.activated;

export const getSlowestStageWithinExecution = getSlowestStageMetric;

export const getProviderMetrics = (metrics: MetricsSnapshot) => metrics.provider;

export const getTokenMetrics = (metrics: MetricsSnapshot) => metrics.tokens;

export const getSafetyMetrics = (metrics: MetricsSnapshot) => metrics.safety;

export const getConfidenceMetrics = (metrics: MetricsSnapshot) => metrics.confidence;

export const getRetryMetrics = (metrics: MetricsSnapshot) => metrics.retry;

export const getFallbackMetrics = (metrics: MetricsSnapshot) => metrics.fallback;

export const getWarningsByCategory = (metrics: MetricsSnapshot, category: MetricCategory) =>
  Object.freeze(metrics.warnings.filter((warning) => warning.category === category));

export const hasTokenUsage = (metrics: MetricsSnapshot): boolean => metrics.tokens.availability !== 'unavailable';

export const isMetricAvailable = (metrics: MetricsSnapshot, category: MetricCategory): boolean =>
  metrics.availability[category] === 'available';

export const getUnavailableCategories = (metrics: MetricsSnapshot): readonly MetricCategory[] =>
  Object.freeze((Object.entries(metrics.availability) as readonly [MetricCategory, MetricAvailability][])
    .filter(([, availability]) => availability !== 'available')
    .map(([category]) => category));
