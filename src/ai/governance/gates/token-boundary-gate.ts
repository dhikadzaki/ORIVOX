import { isRequiredGate, type QualityGateContext } from './gate-context.js';
import { createGateEvidence, createGateResult } from './gate-result.js';

const GATE_ID = 'token_boundary';

export const evaluateTokenBoundaryGate = (context: QualityGateContext) => {
  const required = isRequiredGate(context, GATE_ID);
  const tokens = context.metrics?.tokens;
  const maximumTokenUsage = context.policy.thresholds.maximumTokenUsage;
  const total = tokens?.totalTokens ?? tokens?.calculatedTotal;
  if (total === undefined) {
    return createGateResult({
      gateId: GATE_ID,
      name: 'Token Boundary Gate',
      category: 'token',
      status: required ? 'fail' : 'not_applicable',
      required,
      severity: required ? 'high' : 'info',
      evidence: [createGateEvidence({ source: 'metrics', ref: 'tokens.totalTokens', label: 'token_total_available', value: false })],
      findings: required ? ['token_usage_missing'] : [],
      message: required ? 'Token usage is required.' : 'Token usage is not available for optional evaluation.',
    });
  }
  const invalid = total < 0 || !Number.isFinite(total);
  const exceeded = maximumTokenUsage !== undefined && total > maximumTokenUsage;
  return createGateResult({
    gateId: GATE_ID,
    name: 'Token Boundary Gate',
    category: 'token',
    status: invalid || exceeded ? 'fail' : 'pass',
    required,
    severity: invalid || exceeded ? 'high' : 'info',
    evidence: [
      createGateEvidence({ source: 'metrics', ref: 'tokens.totalTokens', label: 'token_total', value: total }),
      createGateEvidence({ source: 'policy', ref: 'thresholds.maximumTokenUsage', label: 'maximum_token_usage', value: maximumTokenUsage ?? false }),
    ],
    findings: invalid ? ['token_usage_invalid'] : exceeded ? ['token_usage_threshold_exceeded'] : [],
    message: invalid || exceeded ? 'Token usage did not satisfy governance policy.' : 'Token usage is within governance boundary.',
  });
};
