import { isRequiredGate, type QualityGateContext } from './gate-context.js';
import { createGateEvidence, createGateResult } from './gate-result.js';

const GATE_ID = 'retry';

export const evaluateRetryGate = (context: QualityGateContext) => {
  const required = isRequiredGate(context, GATE_ID);
  const retryCount = context.metrics?.retry.retryCount ?? context.metrics?.retry.totalRetryCount;
  const maximumRetryCount = context.policy.thresholds.maximumRetryCount;
  if (retryCount === undefined) {
    return createGateResult({
      gateId: GATE_ID,
      name: 'Retry Gate',
      category: 'retry',
      status: required ? 'fail' : 'not_applicable',
      required,
      severity: required ? 'high' : 'info',
      evidence: [createGateEvidence({ source: 'metrics', ref: 'retry.retryCount', label: 'retry_count_available', value: false })],
      findings: required ? ['retry_metrics_missing'] : [],
      message: required ? 'Retry metrics are required.' : 'Retry metrics are not available for optional evaluation.',
    });
  }
  const exceeded = maximumRetryCount !== undefined && retryCount > maximumRetryCount;
  return createGateResult({
    gateId: GATE_ID,
    name: 'Retry Gate',
    category: 'retry',
    status: exceeded ? 'fail' : retryCount > 0 ? 'warn' : 'pass',
    required,
    severity: exceeded ? 'high' : retryCount > 0 ? 'medium' : 'info',
    evidence: [
      createGateEvidence({ source: 'metrics', ref: 'retry.retryCount', label: 'retry_count', value: retryCount }),
      createGateEvidence({ source: 'policy', ref: 'thresholds.maximumRetryCount', label: 'maximum_retry_count', value: maximumRetryCount ?? false }),
    ],
    findings: exceeded ? ['retry_threshold_exceeded'] : retryCount > 0 ? ['retry_observed'] : [],
    message: exceeded ? 'Retry count exceeds governance policy.' : 'Retry behavior is acceptable for governance.',
  });
};
