import { isRequiredGate, type QualityGateContext } from './gate-context.js';
import { createGateEvidence, createGateResult } from './gate-result.js';

const GATE_ID = 'input_availability';

export const evaluateInputAvailabilityGate = (context: QualityGateContext) => {
  const required = isRequiredGate(context, GATE_ID);
  const requiredInputs = context.sourcePolicy?.requiredInputs ?? ['timeline', 'metrics', 'diagnostics', 'execution_report', 'policy'];
  const missing = requiredInputs.filter((input) => {
    if (input === 'policy') return context.sourcePolicy === undefined;
    if (input === 'timeline') return context.timeline === undefined;
    if (input === 'metrics') return context.metrics === undefined;
    if (input === 'diagnostics') return context.diagnostics === undefined;
    return context.report === undefined;
  });
  const evidence = requiredInputs.map((input) => createGateEvidence({
    source: input === 'policy' ? 'policy' : 'validator',
    ref: input,
    label: 'input_available',
    value: !missing.includes(input),
  }));
  const policyMissing = missing.includes('policy');
  return createGateResult({
    gateId: GATE_ID,
    name: 'Input Availability Gate',
    category: 'policy',
    status: policyMissing ? 'blocked' : missing.length === 0 ? 'pass' : required ? 'fail' : 'warn',
    required,
    severity: policyMissing ? 'critical' : missing.length === 0 ? 'info' : required ? 'high' : 'medium',
    evidence,
    findings: missing,
    message: missing.length === 0 ? 'Required governance inputs are available.' : `Missing governance inputs: ${missing.join(', ')}.`,
  });
};
