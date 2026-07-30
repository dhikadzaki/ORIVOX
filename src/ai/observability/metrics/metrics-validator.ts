import { MetricsError, type MetricsErrorCode } from './metrics-errors.js';
import type { MetricCategory, MetricValidationIssue, MetricWarning, MetricsPolicy, MetricsPolicyMode, MetricsValidationResult } from './metrics.types.js';

export const createMetricWarning = (details: MetricWarning): MetricWarning => Object.freeze(details);

export const pushMetricWarningByMode = (
  warnings: MetricWarning[],
  mode: MetricsPolicyMode,
  errorCode: MetricsErrorCode,
  warning: MetricWarning
): void => {
  if (mode === 'reject') {
    throw new MetricsError({
      code: errorCode,
      message: warning.message,
      executionId: warning.executionId,
      metadata: warning.metadata,
    });
  }
  if (mode === 'warn') warnings.push(warning);
};

export const createValidationResult = (details: {
  readonly errors?: readonly MetricValidationIssue[];
  readonly warnings?: readonly MetricWarning[];
  readonly checkedCategories?: readonly MetricCategory[];
  readonly omittedCategories?: readonly MetricCategory[];
  readonly invalidCategories?: readonly MetricCategory[];
} = {}): MetricsValidationResult => Object.freeze({
  valid: (details.errors ?? []).length === 0 && (details.invalidCategories ?? []).length === 0,
  errors: Object.freeze([...(details.errors ?? [])]),
  warnings: Object.freeze([...(details.warnings ?? [])]),
  checkedCategories: Object.freeze([...(details.checkedCategories ?? [])]),
  omittedCategories: Object.freeze([...(details.omittedCategories ?? [])]),
  invalidCategories: Object.freeze([...(details.invalidCategories ?? [])]),
});

export const validateMetricsInputs = (details: {
  readonly executionId: string;
  readonly timelineValid: boolean;
  readonly eventCount: number;
  readonly stageCount: number;
  readonly eventExecutionMismatch: boolean;
  readonly policy: MetricsPolicy;
  readonly warnings: MetricWarning[];
}): void => {
  if (details.policy.requireCompleteTimeline && !details.timelineValid) {
    throw new MetricsError({ code: 'METRICS_TIMELINE_INVALID', message: 'Metrics policy requires a complete valid timeline.', executionId: details.executionId });
  }
  if (!details.timelineValid) {
    pushMetricWarningByMode(details.warnings, details.policy.invalidTimelineMode, 'METRICS_TIMELINE_INVALID', createMetricWarning({
      code: 'METRICS_TIMELINE_INVALID',
      message: 'Metrics were built from an invalid or incomplete timeline.',
      executionId: details.executionId,
      category: 'execution',
    }));
  }
  if (details.eventExecutionMismatch) {
    pushMetricWarningByMode(details.warnings, details.policy.eventExecutionMismatchMode, 'METRICS_EVENT_EXECUTION_MISMATCH', createMetricWarning({
      code: 'METRICS_EVENT_EXECUTION_MISMATCH',
      message: 'Metrics event input contains another execution ID.',
      executionId: details.executionId,
    }));
  }
  if (details.eventCount > details.policy.maximumEvents) {
    throw new MetricsError({ code: 'METRICS_LIMIT_EXCEEDED', message: 'Metrics event limit exceeded.', executionId: details.executionId, metadata: { maximumEvents: details.policy.maximumEvents } });
  }
  if (details.stageCount > details.policy.maximumStages) {
    throw new MetricsError({ code: 'METRICS_LIMIT_EXCEEDED', message: 'Metrics stage limit exceeded.', executionId: details.executionId, metadata: { maximumStages: details.policy.maximumStages } });
  }
};

export const ensureNonNegativeInteger = (details: {
  readonly value: unknown;
  readonly name: string;
  readonly executionId?: string;
  readonly category: MetricCategory;
  readonly warnings: MetricWarning[];
  readonly policy: MetricsPolicy;
}): number | undefined => {
  if (details.value === undefined) return undefined;
  if (typeof details.value !== 'number' || !Number.isInteger(details.value) || details.value < 0 || !Number.isFinite(details.value)) {
    pushMetricWarningByMode(details.warnings, details.policy.tokenValidationMode, 'METRICS_TOKEN_USAGE_INVALID', createMetricWarning({
      code: 'METRICS_TOKEN_VALUE_INVALID',
      message: `${details.name} must be a finite non-negative integer.`,
      executionId: details.executionId,
      category: details.category,
    }));
    return undefined;
  }
  return details.value;
};

export const trimMetricWarnings = (warnings: readonly MetricWarning[], policy: MetricsPolicy): readonly MetricWarning[] =>
  Object.freeze(warnings.slice(0, policy.maximumWarnings));
