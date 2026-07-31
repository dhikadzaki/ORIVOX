import { isRequiredGate, type QualityGateContext } from './gate-context.js';
import { createGateEvidence, createGateResult } from './gate-result.js';

const GATE_ID = 'confidence';

export const evaluateConfidenceGate = (context: QualityGateContext) => {
  const required = isRequiredGate(context, GATE_ID);
  const confidence = context.metrics?.confidence;
  const threshold = context.policy.thresholds.minimumConfidenceScore;
  const score = confidence?.confidenceScore ?? confidence?.score;
  const highDiagnostic = context.diagnostics?.diagnostics.some((diagnostic) => diagnostic.category === 'confidence' && (diagnostic.severity === 'error' || diagnostic.severity === 'critical')) ?? false;
  if (score === undefined) {
    return createGateResult({
      gateId: GATE_ID,
      name: 'Confidence Gate',
      category: 'confidence',
      status: threshold !== undefined || required ? 'fail' : 'not_applicable',
      required,
      severity: threshold !== undefined || required ? 'high' : 'info',
      evidence: [createGateEvidence({ source: 'metrics', ref: 'confidence.score', label: 'confidence_available', value: false })],
      findings: threshold !== undefined || required ? ['confidence_missing'] : [],
      message: threshold !== undefined || required ? 'Confidence score is required by governance policy.' : 'Confidence score is not available and no threshold applies.',
    });
  }
  const invalid = score < 0 || score > 1 || !Number.isFinite(score);
  const belowThreshold = threshold !== undefined && score < threshold;
  return createGateResult({
    gateId: GATE_ID,
    name: 'Confidence Gate',
    category: 'confidence',
    status: invalid || highDiagnostic ? 'fail' : belowThreshold ? 'warn' : 'pass',
    required,
    severity: invalid || highDiagnostic ? 'high' : belowThreshold ? 'medium' : 'info',
    evidence: [
      createGateEvidence({ source: 'metrics', ref: 'confidence.score', label: 'confidence_score', value: score }),
      createGateEvidence({ source: 'policy', ref: 'thresholds.minimumConfidenceScore', label: 'minimum_confidence', value: threshold ?? false }),
      createGateEvidence({ source: 'diagnostics', ref: 'confidence.high', label: 'high_confidence_diagnostic', value: highDiagnostic }),
    ],
    findings: invalid ? ['confidence_invalid'] : highDiagnostic ? ['confidence_diagnostic_high'] : belowThreshold ? ['confidence_below_threshold'] : [],
    message: invalid || highDiagnostic ? 'Confidence did not satisfy governance policy.' : belowThreshold ? 'Confidence is below governance threshold.' : 'Confidence satisfies governance policy.',
  });
};
