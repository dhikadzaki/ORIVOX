import { isRequiredGate, type QualityGateContext } from './gate-context.js';
import { createGateEvidence, createGateResult } from './gate-result.js';

const GATE_ID = 'evidence_completeness';

export const evaluateEvidenceCompletenessGate = (context: QualityGateContext) => {
  const required = isRequiredGate(context, GATE_ID) || context.policy.thresholds.requireEvidence;
  const results = context.priorResults ?? [];
  if (results.length === 0) {
    return createGateResult({
      gateId: GATE_ID,
      name: 'Evidence Completeness Gate',
      category: 'evidence',
      status: required ? 'warn' : 'not_applicable',
      required,
      severity: required ? 'medium' : 'info',
      evidence: [createGateEvidence({ source: 'validator', ref: 'priorResults', label: 'prior_results', value: 0 })],
      findings: required ? ['evidence_prior_results_missing'] : [],
      message: 'No prior gate results are available for evidence completeness evaluation.',
    });
  }
  const missingEvidence = results.filter((result) => (result.status === 'fail' || result.status === 'blocked') && result.evidence.length === 0);
  return createGateResult({
    gateId: GATE_ID,
    name: 'Evidence Completeness Gate',
    category: 'evidence',
    status: missingEvidence.length > 0 ? 'fail' : 'pass',
    required,
    severity: missingEvidence.length > 0 ? 'high' : 'info',
    evidence: [
      createGateEvidence({ source: 'validator', ref: 'gateResults', label: 'evaluated_gate_results', value: results.length }),
      createGateEvidence({ source: 'validator', ref: 'gateResults.evidence', label: 'missing_required_evidence', value: missingEvidence.length }),
    ],
    findings: missingEvidence.map((result) => `missing_evidence:${result.gateId}`),
    message: missingEvidence.length > 0 ? 'One or more important gate results are missing evidence.' : 'Important gate results include evidence.',
  });
};
