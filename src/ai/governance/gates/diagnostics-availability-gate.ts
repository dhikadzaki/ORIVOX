import { isRequiredGate, type QualityGateContext } from './gate-context.js';
import { createGateEvidence, createGateResult } from './gate-result.js';

const GATE_ID = 'diagnostics_availability';

export const evaluateDiagnosticsAvailabilityGate = (context: QualityGateContext) => {
  const required = isRequiredGate(context, GATE_ID) || context.policy.thresholds.requireDiagnosticsSnapshot;
  if (context.diagnostics === undefined) {
    return createGateResult({
      gateId: GATE_ID,
      name: 'Diagnostics Availability Gate',
      category: 'diagnostics',
      status: required ? 'fail' : 'not_applicable',
      required,
      severity: required ? 'high' : 'info',
      evidence: [createGateEvidence({ source: 'diagnostics', ref: 'diagnostics', label: 'available', value: false })],
      findings: required ? ['diagnostics_missing'] : [],
      message: required ? 'DiagnosticsSnapshot is required.' : 'DiagnosticsSnapshot is not available for optional evaluation.',
    });
  }
  const diagnostics = context.diagnostics;
  const criticalCount = diagnostics.diagnostics.filter((diagnostic) => diagnostic.severity === 'critical').length;
  const invalid = !diagnostics.validation.valid || diagnostics.status === 'unknown';
  return createGateResult({
    gateId: GATE_ID,
    name: 'Diagnostics Availability Gate',
    category: 'diagnostics',
    status: criticalCount > 0 ? 'blocked' : invalid ? 'fail' : diagnostics.summary.partial || diagnostics.status === 'warning' ? 'warn' : 'pass',
    required,
    severity: criticalCount > 0 ? 'critical' : invalid ? 'high' : diagnostics.summary.partial || diagnostics.status === 'warning' ? 'medium' : 'info',
    evidence: [
      createGateEvidence({ source: 'diagnostics', ref: 'validation.valid', label: 'diagnostics_valid', value: diagnostics.validation.valid }),
      createGateEvidence({ source: 'diagnostics', ref: 'summary.critical', label: 'critical_count', value: criticalCount }),
      createGateEvidence({ source: 'diagnostics', ref: 'summary.partial', label: 'partial', value: diagnostics.summary.partial }),
    ],
    findings: criticalCount > 0 ? ['critical_diagnostics_present'] : invalid ? ['diagnostics_invalid'] : diagnostics.summary.partial ? ['diagnostics_partial'] : [],
    message: criticalCount > 0 ? 'Critical diagnostics are present.' : invalid ? 'DiagnosticsSnapshot is invalid or unknown.' : 'DiagnosticsSnapshot is available for governance.',
  });
};
