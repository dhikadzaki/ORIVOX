import { evaluateArchitectureBoundaryGate, evaluateConfidenceGate, evaluateDiagnosticsAvailabilityGate, evaluateEvidenceCompletenessGate, evaluateExecutionReportAvailabilityGate, evaluateExportReadinessGate, evaluateFallbackGate, evaluateFinalApprovalGate, evaluateInputAvailabilityGate, evaluateLifecycleValidityGate, evaluateMetricsAvailabilityGate, evaluatePerformanceGate, evaluateProviderReliabilityGate, evaluateRetryGate, evaluateSafetyGate, evaluateSerializationSafetyGate, evaluateTokenBoundaryGate, GOVERNANCE_GATE_ORDER, skippedGateResult, type GovernanceGateId, type QualityGateContext, type QualityGateEvaluator } from '../gates/index.js';
import type { GovernanceError, GovernanceWarning, QualityGateResult } from '../models/index.js';

export type QualityGateEvaluationResult = Readonly<{
  gateResults: readonly QualityGateResult[];
  warnings: readonly GovernanceWarning[];
  errors: readonly GovernanceError[];
}>;

export type QualityGateEngine = Readonly<{
  evaluate: (context: QualityGateContext) => QualityGateEvaluationResult;
}>;

const GATE_EVALUATORS: Readonly<Record<GovernanceGateId, QualityGateEvaluator>> = Object.freeze({
  input_availability: evaluateInputAvailabilityGate,
  lifecycle_validity: evaluateLifecycleValidityGate,
  metrics_availability: evaluateMetricsAvailabilityGate,
  diagnostics_availability: evaluateDiagnosticsAvailabilityGate,
  execution_report_availability: evaluateExecutionReportAvailabilityGate,
  safety: evaluateSafetyGate,
  confidence: evaluateConfidenceGate,
  retry: evaluateRetryGate,
  fallback: evaluateFallbackGate,
  token_boundary: evaluateTokenBoundaryGate,
  performance: evaluatePerformanceGate,
  provider_reliability: evaluateProviderReliabilityGate,
  serialization_safety: evaluateSerializationSafetyGate,
  evidence_completeness: evaluateEvidenceCompletenessGate,
  architecture_boundary: evaluateArchitectureBoundaryGate,
  export_readiness: evaluateExportReadinessGate,
  final_approval: evaluateFinalApprovalGate,
});

const warningFromGate = (gate: QualityGateResult): GovernanceWarning => Object.freeze({
  code: `GOVERNANCE_GATE_${gate.gateId.toUpperCase()}_WARNING`,
  category: gate.category,
  severity: gate.severity === 'critical' ? 'high' : gate.severity,
  message: gate.message,
  evidence: gate.evidence,
});

const errorFromGate = (gate: QualityGateResult): GovernanceError => Object.freeze({
  code: `GOVERNANCE_GATE_${gate.gateId.toUpperCase()}_ERROR`,
  category: gate.category,
  severity: gate.severity,
  message: gate.message,
  recoverable: true,
  evidence: gate.evidence,
});

const errorFromUnexpectedGateFailure = (gateId: string): GovernanceError => Object.freeze({
  code: 'GOVERNANCE_GATE_EVALUATION_FAILED',
  category: 'policy',
  severity: 'high',
  message: `Governance gate '${gateId}' could not be evaluated safely.`,
  recoverable: true,
  evidence: Object.freeze([Object.freeze({ id: `validator:${gateId}:evaluation_failed`, source: 'validator', ref: gateId, label: 'evaluation_failed', safe: true })]),
});

const shouldEvaluateGate = (context: QualityGateContext, gateId: GovernanceGateId): boolean =>
  context.policy.requiredGateIds.includes(gateId) || context.policy.optionalGateIds.includes(gateId);

export const evaluateQualityGates = (context: QualityGateContext): QualityGateEvaluationResult => {
  const gateResults: QualityGateResult[] = [];
  const warnings: GovernanceWarning[] = [];
  const errors: GovernanceError[] = [];
  for (const gateId of GOVERNANCE_GATE_ORDER) {
    if (context.policy.disabledGateIds.includes(gateId)) {
      gateResults.push(skippedGateResult(gateId, gateId, 'policy'));
      continue;
    }
    if (!shouldEvaluateGate(context, gateId)) continue;
    const evaluator = GATE_EVALUATORS[gateId];
    try {
      const result = evaluator(Object.freeze({ ...context, priorResults: Object.freeze([...gateResults]) }));
      gateResults.push(result);
      if (result.status === 'warn') warnings.push(warningFromGate(result));
      if (result.status === 'fail' || result.status === 'blocked') errors.push(errorFromGate(result));
    } catch {
      errors.push(errorFromUnexpectedGateFailure(gateId));
    }
  }
  return Object.freeze({
    gateResults: Object.freeze(gateResults),
    warnings: Object.freeze(warnings),
    errors: Object.freeze(errors),
  });
};

export const createQualityGateEngine = (): QualityGateEngine => Object.freeze({
  evaluate: evaluateQualityGates,
});
