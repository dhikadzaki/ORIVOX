import { isRequiredGate, type QualityGateContext } from './gate-context.js';
import { createGateEvidence, createGateResult } from './gate-result.js';

const GATE_ID = 'performance';

export const evaluatePerformanceGate = (context: QualityGateContext) => {
  const required = isRequiredGate(context, GATE_ID);
  const duration = context.metrics?.execution.durationMs;
  const latency = context.metrics?.provider.latencyMs;
  const maximumDuration = context.policy.thresholds.maximumExecutionDurationMs;
  const maximumLatency = context.policy.thresholds.maximumProviderLatencyMs;
  const durationExceeded = duration !== undefined && maximumDuration !== undefined && duration > maximumDuration;
  const latencyExceeded = latency !== undefined && maximumLatency !== undefined && latency > maximumLatency;
  const applicable = maximumDuration !== undefined || maximumLatency !== undefined;
  return createGateResult({
    gateId: GATE_ID,
    name: 'Performance Gate',
    category: 'performance',
    status: durationExceeded || latencyExceeded ? 'fail' : applicable ? 'pass' : required ? 'warn' : 'not_applicable',
    required,
    severity: durationExceeded || latencyExceeded ? 'high' : applicable ? 'info' : required ? 'medium' : 'info',
    evidence: [
      createGateEvidence({ source: 'metrics', ref: 'execution.durationMs', label: 'execution_duration', value: duration ?? false, unit: duration === undefined ? undefined : 'ms' }),
      createGateEvidence({ source: 'metrics', ref: 'provider.latencyMs', label: 'provider_latency', value: latency ?? false, unit: latency === undefined ? undefined : 'ms' }),
    ],
    findings: durationExceeded ? ['execution_duration_threshold_exceeded'] : latencyExceeded ? ['provider_latency_threshold_exceeded'] : !applicable && required ? ['performance_thresholds_missing'] : [],
    message: durationExceeded || latencyExceeded ? 'Performance exceeds governance policy.' : applicable ? 'Performance satisfies configured governance thresholds.' : 'No performance thresholds are configured.',
  });
};
