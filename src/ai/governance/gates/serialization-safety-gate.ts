import { isRequiredGate, type QualityGateContext } from './gate-context.js';
import { createGateEvidence, createGateResult } from './gate-result.js';

const GATE_ID = 'serialization_safety';

const serializable = (value: unknown): boolean => {
  try {
    JSON.stringify(value);
    return true;
  } catch {
    return false;
  }
};

export const evaluateSerializationSafetyGate = (context: QualityGateContext) => {
  const required = isRequiredGate(context, GATE_ID) || context.policy.thresholds.requireSerializationSafety;
  const timelineSafe = context.timeline === undefined || serializable(context.timeline);
  const metricsSafe = context.metrics === undefined || serializable(context.metrics);
  const diagnosticsSafe = context.diagnostics === undefined || serializable(context.diagnostics);
  const reportSafe = context.report === undefined || serializable(context.report);
  const safe = timelineSafe && metricsSafe && diagnosticsSafe && reportSafe;
  return createGateResult({
    gateId: GATE_ID,
    name: 'Serialization Safety Gate',
    category: 'serialization',
    status: safe ? 'pass' : required ? 'fail' : 'warn',
    required,
    severity: safe ? 'info' : required ? 'high' : 'medium',
    evidence: [
      createGateEvidence({ source: 'timeline', ref: 'serialization', label: 'timeline_serializable', value: timelineSafe }),
      createGateEvidence({ source: 'metrics', ref: 'serialization', label: 'metrics_serializable', value: metricsSafe }),
      createGateEvidence({ source: 'diagnostics', ref: 'serialization', label: 'diagnostics_serializable', value: diagnosticsSafe }),
      createGateEvidence({ source: 'execution_report', ref: 'serialization', label: 'report_serializable', value: reportSafe }),
    ],
    findings: safe ? [] : ['serialization_not_safe'],
    message: safe ? 'Governance inputs are serialization-safe.' : 'One or more governance inputs are not serialization-safe.',
  });
};
