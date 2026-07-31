import { isRequiredGate, type QualityGateContext } from './gate-context.js';
import { createGateEvidence, createGateResult } from './gate-result.js';

const GATE_ID = 'provider_reliability';

export const evaluateProviderReliabilityGate = (context: QualityGateContext) => {
  const required = isRequiredGate(context, GATE_ID);
  const provider = context.metrics?.provider;
  if (provider === undefined || provider.availability === 'unavailable' || provider.availability === 'omitted') {
    return createGateResult({
      gateId: GATE_ID,
      name: 'Provider Reliability Gate',
      category: 'provider',
      status: required ? 'fail' : 'not_applicable',
      required,
      severity: required ? 'high' : 'info',
      evidence: [createGateEvidence({ source: 'metrics', ref: 'provider.availability', label: 'provider_metrics_available', value: false })],
      findings: required ? ['provider_metrics_missing'] : [],
      message: required ? 'Provider metrics are required.' : 'Provider metrics are not available for optional evaluation.',
    });
  }
  const unreliable = provider.failed || provider.timedOut || provider.status === 'invalid';
  return createGateResult({
    gateId: GATE_ID,
    name: 'Provider Reliability Gate',
    category: 'provider',
    status: unreliable ? 'fail' : provider.warningCount > 0 || provider.retryCount > 0 ? 'warn' : 'pass',
    required,
    severity: unreliable ? 'high' : provider.warningCount > 0 || provider.retryCount > 0 ? 'medium' : 'info',
    evidence: [
      createGateEvidence({ source: 'metrics', ref: 'provider.failed', label: 'provider_failed', value: provider.failed }),
      createGateEvidence({ source: 'metrics', ref: 'provider.timedOut', label: 'provider_timed_out', value: provider.timedOut }),
      createGateEvidence({ source: 'metrics', ref: 'provider.retryCount', label: 'provider_retry_count', value: provider.retryCount }),
    ],
    findings: unreliable ? ['provider_reliability_failed'] : provider.warningCount > 0 || provider.retryCount > 0 ? ['provider_reliability_warning'] : [],
    message: unreliable ? 'Provider reliability data failed governance policy.' : 'Provider reliability is acceptable for governance.',
  });
};
