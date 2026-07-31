import { isRequiredGate, type QualityGateContext } from './gate-context.js';
import { createGateEvidence, createGateResult } from './gate-result.js';

const GATE_ID = 'metrics_availability';

export const evaluateMetricsAvailabilityGate = (context: QualityGateContext) => {
  const required = isRequiredGate(context, GATE_ID);
  if (context.metrics === undefined) {
    return createGateResult({
      gateId: GATE_ID,
      name: 'Metrics Availability Gate',
      category: 'metrics',
      status: required ? 'fail' : 'not_applicable',
      required,
      severity: required ? 'high' : 'info',
      evidence: [createGateEvidence({ source: 'metrics', ref: 'metrics', label: 'available', value: false })],
      findings: required ? ['metrics_missing'] : [],
      message: required ? 'MetricsSnapshot is required.' : 'MetricsSnapshot is not available for optional evaluation.',
    });
  }
  const metrics = context.metrics;
  const unavailableCategories = Object.entries(metrics.availability).filter(([, availability]) => availability === 'unavailable' || availability === 'omitted' || availability === 'invalid');
  const invalid = !metrics.validation.valid || metrics.status === 'invalid';
  const partial = metrics.status === 'partial' || metrics.status === 'unavailable' || unavailableCategories.length > 0;
  return createGateResult({
    gateId: GATE_ID,
    name: 'Metrics Availability Gate',
    category: 'metrics',
    status: invalid ? 'fail' : partial ? 'warn' : 'pass',
    required,
    severity: invalid ? 'high' : partial ? 'medium' : 'info',
    evidence: [
      createGateEvidence({ source: 'metrics', ref: 'validation.valid', label: 'metrics_valid', value: metrics.validation.valid }),
      createGateEvidence({ source: 'metrics', ref: 'status', label: 'metrics_status', value: metrics.status }),
      createGateEvidence({ source: 'metrics', ref: 'availability', label: 'unavailable_categories', value: unavailableCategories.length }),
    ],
    findings: invalid ? ['metrics_invalid'] : partial ? ['metrics_partial'] : [],
    message: invalid ? 'MetricsSnapshot is invalid.' : partial ? 'MetricsSnapshot is partially available.' : 'MetricsSnapshot is available and valid.',
  });
};
