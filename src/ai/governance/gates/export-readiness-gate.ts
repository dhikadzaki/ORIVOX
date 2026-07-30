import { isRequiredGate, type QualityGateContext } from './gate-context.js';
import { createGateEvidence, createGateResult } from './gate-result.js';

const GATE_ID = 'export_readiness';

export const evaluateExportReadinessGate = (context: QualityGateContext) => {
  const required = isRequiredGate(context, GATE_ID);
  if (context.report === undefined) {
    return createGateResult({
      gateId: GATE_ID,
      name: 'Export Readiness Gate',
      category: 'report',
      status: required ? 'fail' : 'not_applicable',
      required,
      severity: required ? 'high' : 'info',
      evidence: [createGateEvidence({ source: 'execution_report', ref: 'report', label: 'available', value: false })],
      findings: required ? ['export_readiness_report_missing'] : [],
      message: required ? 'ExecutionReport is required to classify export readiness.' : 'ExecutionReport is not available for optional export readiness classification.',
    });
  }
  const report = context.report;
  const ready = report.validation.valid && report.validation.serializationSafe && report.status !== 'invalid' && report.executionId.length > 0;
  return createGateResult({
    gateId: GATE_ID,
    name: 'Export Readiness Gate',
    category: 'report',
    status: ready ? 'pass' : required ? 'fail' : 'warn',
    required,
    severity: ready ? 'info' : required ? 'high' : 'medium',
    evidence: [
      createGateEvidence({ source: 'execution_report', ref: 'validation.valid', label: 'report_valid', value: report.validation.valid }),
      createGateEvidence({ source: 'execution_report', ref: 'validation.serializationSafe', label: 'report_serialization_safe', value: report.validation.serializationSafe }),
      createGateEvidence({ source: 'execution_report', ref: 'executionId', label: 'report_identity_available', value: report.executionId.length > 0 }),
    ],
    findings: ready ? [] : ['export_readiness_not_satisfied'],
    message: ready ? 'ExecutionReport is ready for future export usage.' : 'ExecutionReport is not ready for future export usage.',
  });
};
