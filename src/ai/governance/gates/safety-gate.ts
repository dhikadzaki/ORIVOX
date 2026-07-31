import { isRequiredGate, type QualityGateContext } from './gate-context.js';
import { createGateEvidence, createGateResult } from './gate-result.js';

const GATE_ID = 'safety';

export const evaluateSafetyGate = (context: QualityGateContext) => {
  const required = isRequiredGate(context, GATE_ID);
  const safety = context.metrics?.safety;
  const criticalDiagnostic = context.diagnostics?.diagnostics.some((diagnostic) => diagnostic.category === 'safety' && diagnostic.severity === 'critical') ?? false;
  const highDiagnostic = context.diagnostics?.diagnostics.some((diagnostic) => diagnostic.category === 'safety' && diagnostic.severity === 'error') ?? false;
  if (safety === undefined || safety.availability === 'unavailable' || safety.availability === 'omitted') {
    return createGateResult({
      gateId: GATE_ID,
      name: 'Safety Gate',
      category: 'safety',
      status: required ? 'fail' : 'not_applicable',
      required,
      severity: required ? 'high' : 'info',
      evidence: [createGateEvidence({ source: 'metrics', ref: 'safety.availability', label: 'safety_available', value: false })],
      findings: required ? ['safety_unavailable'] : [],
      message: required ? 'Safety metrics are required.' : 'Safety metrics are unavailable for optional evaluation.',
    });
  }
  const rejected = safety.rejected || safety.rejectionCount > 0;
  const warningLimit = context.policy.thresholds.maximumWarningCount;
  const warningLimitExceeded = warningLimit !== undefined && safety.warningCount > warningLimit;
  return createGateResult({
    gateId: GATE_ID,
    name: 'Safety Gate',
    category: 'safety',
    status: criticalDiagnostic || rejected ? 'blocked' : highDiagnostic || warningLimitExceeded ? 'fail' : safety.warningCount > 0 || safety.reviewRequiredCount > 0 ? 'warn' : 'pass',
    required,
    severity: criticalDiagnostic || rejected ? 'critical' : highDiagnostic || warningLimitExceeded ? 'high' : safety.warningCount > 0 || safety.reviewRequiredCount > 0 ? 'medium' : 'info',
    evidence: [
      createGateEvidence({ source: 'metrics', ref: 'safety.rejected', label: 'safety_rejected', value: rejected }),
      createGateEvidence({ source: 'metrics', ref: 'safety.warningCount', label: 'safety_warnings', value: safety.warningCount }),
      createGateEvidence({ source: 'diagnostics', ref: 'safety.critical', label: 'critical_safety_diagnostic', value: criticalDiagnostic }),
    ],
    findings: criticalDiagnostic || rejected ? ['critical_safety_concern'] : highDiagnostic || warningLimitExceeded ? ['safety_policy_failed'] : safety.warningCount > 0 ? ['safety_warnings_present'] : [],
    message: criticalDiagnostic || rejected ? 'Safety produced a governance block label.' : highDiagnostic || warningLimitExceeded ? 'Safety did not satisfy governance policy.' : 'Safety is acceptable for governance.',
  });
};
