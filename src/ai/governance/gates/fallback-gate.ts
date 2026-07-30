import { isRequiredGate, type QualityGateContext } from './gate-context.js';
import { createGateEvidence, createGateResult } from './gate-result.js';

const GATE_ID = 'fallback';

export const evaluateFallbackGate = (context: QualityGateContext) => {
  const required = isRequiredGate(context, GATE_ID);
  const fallback = context.metrics?.fallback;
  if (fallback === undefined) {
    return createGateResult({
      gateId: GATE_ID,
      name: 'Fallback Gate',
      category: 'fallback',
      status: required ? 'fail' : 'not_applicable',
      required,
      severity: required ? 'high' : 'info',
      evidence: [createGateEvidence({ source: 'metrics', ref: 'fallback', label: 'fallback_metrics_available', value: false })],
      findings: required ? ['fallback_metrics_missing'] : [],
      message: required ? 'Fallback metrics are required.' : 'Fallback metrics are not available for optional evaluation.',
    });
  }
  const count = fallback.activationCount;
  const maximumFallbackCount = context.policy.thresholds.maximumFallbackCount;
  const exceeded = maximumFallbackCount !== undefined && count > maximumFallbackCount;
  const missingReason = fallback.activated && fallback.reason === undefined && fallback.reasonCode === undefined;
  return createGateResult({
    gateId: GATE_ID,
    name: 'Fallback Gate',
    category: 'fallback',
    status: exceeded ? 'fail' : missingReason || fallback.activated ? 'warn' : 'pass',
    required,
    severity: exceeded ? 'high' : missingReason || fallback.activated ? 'medium' : 'info',
    evidence: [
      createGateEvidence({ source: 'metrics', ref: 'fallback.activationCount', label: 'fallback_count', value: count }),
      createGateEvidence({ source: 'policy', ref: 'thresholds.maximumFallbackCount', label: 'maximum_fallback_count', value: maximumFallbackCount ?? false }),
      createGateEvidence({ source: 'metrics', ref: 'fallback.reason', label: 'fallback_reason_available', value: !missingReason }),
    ],
    findings: exceeded ? ['fallback_threshold_exceeded'] : missingReason ? ['fallback_reason_missing'] : fallback.activated ? ['fallback_observed'] : [],
    message: exceeded ? 'Fallback count exceeds governance policy.' : 'Fallback behavior is acceptable for governance.',
  });
};
