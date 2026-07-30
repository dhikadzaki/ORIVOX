import { isRequiredGate, type QualityGateContext } from './gate-context.js';
import { createGateEvidence, createGateResult } from './gate-result.js';

const GATE_ID = 'execution_report_availability';

export const evaluateExecutionReportAvailabilityGate = (context: QualityGateContext) => {
  const required = isRequiredGate(context, GATE_ID) || context.policy.thresholds.requireExecutionReport;
  if (context.report === undefined) {
    return createGateResult({
      gateId: GATE_ID,
      name: 'Execution Report Availability Gate',
      category: 'report',
      status: required ? 'fail' : 'not_applicable',
      required,
      severity: required ? 'high' : 'info',
      evidence: [createGateEvidence({ source: 'execution_report', ref: 'report', label: 'available', value: false })],
      findings: required ? ['execution_report_missing'] : [],
      message: required ? 'ExecutionReport is required.' : 'ExecutionReport is not available for optional evaluation.',
    });
  }
  const report = context.report;
  let serializable = true;
  try {
    JSON.stringify(report);
  } catch {
    serializable = false;
  }
  const invalid = !report.validation.valid || report.status === 'invalid' || !serializable;
  const partial = report.status === 'partial' || report.sourceSummary.sourcePartial;
  return createGateResult({
    gateId: GATE_ID,
    name: 'Execution Report Availability Gate',
    category: 'report',
    status: invalid ? 'fail' : partial ? 'warn' : 'pass',
    required,
    severity: invalid ? 'high' : partial ? 'medium' : 'info',
    evidence: [
      createGateEvidence({ source: 'execution_report', ref: 'validation.valid', label: 'report_valid', value: report.validation.valid }),
      createGateEvidence({ source: 'execution_report', ref: 'status', label: 'report_status', value: report.status }),
      createGateEvidence({ source: 'execution_report', ref: 'serialization', label: 'serializable', value: serializable }),
    ],
    findings: invalid ? ['execution_report_invalid'] : partial ? ['execution_report_partial'] : [],
    message: invalid ? 'ExecutionReport is not governance-ready.' : partial ? 'ExecutionReport is partially available.' : 'ExecutionReport is available for governance.',
  });
};
