import { isRequiredGate, type QualityGateContext } from './gate-context.js';
import { createGateEvidence, createGateResult } from './gate-result.js';

const GATE_ID = 'lifecycle_validity';

export const evaluateLifecycleValidityGate = (context: QualityGateContext) => {
  const required = isRequiredGate(context, GATE_ID);
  if (context.timeline === undefined) {
    return createGateResult({
      gateId: GATE_ID,
      name: 'Lifecycle Validity Gate',
      category: 'lifecycle',
      status: required ? 'fail' : 'not_applicable',
      required,
      severity: required ? 'high' : 'info',
      evidence: [createGateEvidence({ source: 'timeline', ref: 'timeline', label: 'available', value: false })],
      findings: required ? ['timeline_missing'] : [],
      message: required ? 'TimelineSnapshot is required for lifecycle validation.' : 'TimelineSnapshot is not available for optional lifecycle validation.',
    });
  }
  const timeline = context.timeline;
  const started = timeline.executionSpan.startEventId !== undefined || timeline.executionSpan.startedAt !== undefined || timeline.status !== 'pending';
  const terminal = timeline.executionSpan.endEventId !== undefined || ['completed', 'completed-with-warnings', 'failed', 'cancelled', 'timed-out', 'fallback-completed'].includes(timeline.status);
  const criticalLifecycleDiagnostic = context.diagnostics?.diagnostics.some((diagnostic) => diagnostic.category === 'lifecycle' && diagnostic.severity === 'critical') ?? false;
  const reportContradiction = context.report !== undefined && context.report.executionId !== timeline.executionId;
  const invalid = !timeline.validation.valid || timeline.status === 'invalid' || !started || !terminal || reportContradiction;
  const evidence = [
    createGateEvidence({ source: 'timeline', ref: 'validation.valid', label: 'timeline_valid', value: timeline.validation.valid }),
    createGateEvidence({ source: 'timeline', ref: 'execution.started', label: 'started', value: started }),
    createGateEvidence({ source: 'timeline', ref: 'execution.terminal', label: 'terminal', value: terminal }),
    createGateEvidence({ source: 'diagnostics', ref: 'lifecycle.critical', label: 'critical_lifecycle_diagnostic', value: criticalLifecycleDiagnostic }),
  ];
  if (context.report !== undefined) evidence.push(createGateEvidence({ source: 'execution_report', ref: 'executionId', label: 'matches_timeline', value: !reportContradiction }));
  return createGateResult({
    gateId: GATE_ID,
    name: 'Lifecycle Validity Gate',
    category: 'lifecycle',
    status: criticalLifecycleDiagnostic ? 'blocked' : invalid ? 'fail' : timeline.warnings.length > 0 ? 'warn' : 'pass',
    required,
    severity: criticalLifecycleDiagnostic ? 'critical' : invalid ? 'high' : timeline.warnings.length > 0 ? 'medium' : 'info',
    evidence,
    findings: criticalLifecycleDiagnostic ? ['critical_lifecycle_diagnostic'] : invalid ? ['lifecycle_invalid'] : timeline.warnings.length > 0 ? ['lifecycle_warnings_present'] : [],
    message: criticalLifecycleDiagnostic ? 'Critical lifecycle diagnostic is present.' : invalid ? 'Lifecycle consistency did not satisfy governance requirements.' : 'Lifecycle is governance-valid.',
  });
};
