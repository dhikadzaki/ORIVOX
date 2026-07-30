import { MetricsError } from './metrics-errors.js';
import type { MetricsPolicy, MetricsPolicyMode } from './metrics.types.js';

export const DEFAULT_METRICS_POLICY: MetricsPolicy = Object.freeze({
  requireCompleteTimeline: false,
  allowIncompleteTimeline: true,
  allowUnknownStages: true,
  allowUnknownEvents: true,
  allowPartialMetrics: true,
  missingMetricMode: 'warn',
  invalidMetricMode: 'warn',
  inconsistentSourceMode: 'warn',
  durationValidationMode: 'warn',
  tokenValidationMode: 'warn',
  confidenceValidationMode: 'warn',
  missingEventMode: 'warn',
  invalidTimelineMode: 'warn',
  eventExecutionMismatchMode: 'reject',
  maximumEvents: 512,
  maximumStages: 64,
  maximumWarnings: 128,
  maximumMetadataKeys: 16,
  maximumMetadataDepth: 4,
  includeStageMetrics: true,
  includeProviderMetrics: true,
  includeTokenMetrics: true,
  includeSafetyMetrics: true,
  includeConfidenceMetrics: true,
  includeRetryMetrics: true,
  includeFallbackMetrics: true,
  freezeOutput: true,
});

const isMode = (value: unknown): value is MetricsPolicyMode => value === 'reject' || value === 'warn' || value === 'omit';

const assertBoolean = (value: unknown, name: string): void => {
  if (typeof value !== 'boolean') throw new MetricsError({ code: 'METRICS_CONFIGURATION_ERROR', message: `${name} must be a boolean.` });
};

const assertMode = (value: unknown, name: string): void => {
  if (!isMode(value)) throw new MetricsError({ code: 'METRICS_CONFIGURATION_ERROR', message: `${name} must be reject, warn, or omit.` });
};

const assertPositiveInteger = (value: unknown, name: string, max: number): void => {
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0 || value > max) {
    throw new MetricsError({ code: 'METRICS_CONFIGURATION_ERROR', message: `${name} must be an integer between 1 and ${max}.` });
  }
};

export const resolveMetricsPolicy = (input: Partial<MetricsPolicy> = {}): MetricsPolicy => {
  const policy: MetricsPolicy = Object.freeze({ ...DEFAULT_METRICS_POLICY, ...input });
  assertBoolean(policy.requireCompleteTimeline, 'requireCompleteTimeline');
  assertBoolean(policy.allowIncompleteTimeline, 'allowIncompleteTimeline');
  if (policy.requireCompleteTimeline && policy.allowIncompleteTimeline) {
    throw new MetricsError({ code: 'METRICS_POLICY_INVALID', message: 'requireCompleteTimeline and allowIncompleteTimeline cannot both be true.' });
  }
  assertBoolean(policy.allowUnknownStages, 'allowUnknownStages');
  assertBoolean(policy.allowUnknownEvents, 'allowUnknownEvents');
  assertBoolean(policy.allowPartialMetrics, 'allowPartialMetrics');
  assertMode(policy.missingMetricMode, 'missingMetricMode');
  assertMode(policy.invalidMetricMode, 'invalidMetricMode');
  assertMode(policy.inconsistentSourceMode, 'inconsistentSourceMode');
  assertMode(policy.durationValidationMode, 'durationValidationMode');
  assertMode(policy.tokenValidationMode, 'tokenValidationMode');
  assertMode(policy.confidenceValidationMode, 'confidenceValidationMode');
  assertMode(policy.missingEventMode, 'missingEventMode');
  assertMode(policy.invalidTimelineMode, 'invalidTimelineMode');
  assertMode(policy.eventExecutionMismatchMode, 'eventExecutionMismatchMode');
  assertPositiveInteger(policy.maximumEvents, 'maximumEvents', 10_000);
  assertPositiveInteger(policy.maximumStages, 'maximumStages', 1_000);
  assertPositiveInteger(policy.maximumWarnings, 'maximumWarnings', 10_000);
  assertPositiveInteger(policy.maximumMetadataKeys, 'maximumMetadataKeys', 256);
  assertPositiveInteger(policy.maximumMetadataDepth, 'maximumMetadataDepth', 16);
  assertBoolean(policy.includeStageMetrics, 'includeStageMetrics');
  assertBoolean(policy.includeProviderMetrics, 'includeProviderMetrics');
  assertBoolean(policy.includeTokenMetrics, 'includeTokenMetrics');
  assertBoolean(policy.includeSafetyMetrics, 'includeSafetyMetrics');
  assertBoolean(policy.includeConfidenceMetrics, 'includeConfidenceMetrics');
  assertBoolean(policy.includeRetryMetrics, 'includeRetryMetrics');
  assertBoolean(policy.includeFallbackMetrics, 'includeFallbackMetrics');
  assertBoolean(policy.freezeOutput, 'freezeOutput');
  return policy;
};
