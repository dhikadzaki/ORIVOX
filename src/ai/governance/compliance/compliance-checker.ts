import type { ComplianceFinding, ComplianceStatus, GovernanceError, GovernanceEvidence, GovernanceWarning, QualityGateResult, ResolvedGovernancePolicy, RiskAssessment } from '../models/index.js';
import { deduplicateGovernanceEvidence } from '../evidence/index.js';
import { type GovernanceComplianceCheckId, governanceComplianceOrderOf } from './compliance-order.js';

export type ComplianceCheckInput = Readonly<{
  policy: ResolvedGovernancePolicy;
  gateResults: readonly QualityGateResult[];
  risks?: readonly RiskAssessment[];
  evidence?: readonly GovernanceEvidence[];
}>;

export type ComplianceCheckResult = Readonly<{
  findings: readonly ComplianceFinding[];
  warnings: readonly GovernanceWarning[];
  errors: readonly GovernanceError[];
  evidence: readonly GovernanceEvidence[];
}>;

export type ComplianceChecker = Readonly<{
  check: (input: ComplianceCheckInput) => ComplianceCheckResult;
}>;

const evidence = (source: GovernanceEvidence['source'], ref: string, label: string, value?: string | number | boolean): GovernanceEvidence => Object.freeze({
  id: `ev.${source}.${ref.replace(/[^a-z0-9]+/giu, '.').toLowerCase()}.001`,
  source,
  ref,
  label,
  ...(value === undefined ? {} : { value }),
  safe: true,
});

const finding = (details: {
  readonly checkId: GovernanceComplianceCheckId;
  readonly policyId: string;
  readonly status: ComplianceStatus;
  readonly title: string;
  readonly description: string;
  readonly evidence: readonly GovernanceEvidence[];
  readonly required: boolean;
  readonly affectsDecision: boolean;
  readonly critical?: boolean;
}): ComplianceFinding => Object.freeze({
  id: `compliance.${details.checkId}`,
  ruleId: details.checkId,
  policyId: details.policyId,
  status: details.status,
  title: details.title,
  description: details.description,
  evidence: Object.freeze([...details.evidence]),
  required: details.required,
  affectsDecision: details.affectsDecision,
  metadata: Object.freeze({ checkOrder: governanceComplianceOrderOf(details.checkId), critical: details.critical === true }),
});

const byComplianceOrder = (left: ComplianceFinding, right: ComplianceFinding): number =>
  governanceComplianceOrderOf(left.ruleId) - governanceComplianceOrderOf(right.ruleId) || left.id.localeCompare(right.id);

const warningFromFinding = (item: ComplianceFinding): GovernanceWarning => Object.freeze({
  code: `GOVERNANCE_COMPLIANCE_${item.ruleId.toUpperCase()}_${item.status.toUpperCase()}`,
  category: 'compliance',
  severity: 'medium',
  message: item.description,
  evidence: item.evidence,
});

const errorFromFinding = (item: ComplianceFinding): GovernanceError => Object.freeze({
  code: `GOVERNANCE_COMPLIANCE_${item.ruleId.toUpperCase()}_${item.status.toUpperCase()}`,
  category: 'compliance',
  severity: item.metadata.critical === true ? 'critical' : 'high',
  message: item.description,
  recoverable: true,
  evidence: item.evidence,
});

const gateById = (gateResults: readonly QualityGateResult[], gateId: string): QualityGateResult | undefined =>
  gateResults.find((gate) => gate.gateId === gateId);

const buildComplianceFindings = (input: ComplianceCheckInput): readonly ComplianceFinding[] => {
  const policyEvidence = [
    evidence('policy', 'policyId', 'policy_id_available', input.policy.policyId.length > 0),
    evidence('policy', 'policyVersion', 'policy_version_available', input.policy.policyVersion.length > 0),
  ];
  const missingRequiredGates = input.policy.requiredGateIds.filter((gateId) => gateById(input.gateResults, gateId) === undefined);
  const failedRequiredGates = input.gateResults.filter((gate) => gate.required && (gate.status === 'fail' || gate.status === 'blocked'));
  const safetyGate = gateById(input.gateResults, 'safety');
  const confidenceGate = gateById(input.gateResults, 'confidence');
  const evidenceGate = gateById(input.gateResults, 'evidence_completeness');
  const serializationGate = gateById(input.gateResults, 'serialization_safety');
  const reportGate = gateById(input.gateResults, 'execution_report_availability');
  const architectureGate = gateById(input.gateResults, 'architecture_boundary');
  const finalGate = gateById(input.gateResults, 'final_approval');
  const criticalRisk = input.risks?.some((risk) => risk.level === 'critical') ?? false;
  return Object.freeze([
    finding({ checkId: 'policy', policyId: input.policy.policyId, status: input.policy.policyId.length > 0 && input.policy.policyVersion.length > 0 ? 'compliant' : 'non_compliant', title: 'Policy Compliance', description: 'Resolved governance policy identity is available.', evidence: policyEvidence, required: true, affectsDecision: input.policy.policyId.length === 0 || input.policy.policyVersion.length === 0 }),
    finding({ checkId: 'required_input', policyId: input.policy.policyId, status: gateById(input.gateResults, 'input_availability')?.status === 'pass' ? 'compliant' : 'non_compliant', title: 'Required Input Compliance', description: 'Required governance inputs must be available.', evidence: gateById(input.gateResults, 'input_availability')?.evidence ?? [], required: true, affectsDecision: gateById(input.gateResults, 'input_availability')?.status !== 'pass' }),
    finding({ checkId: 'required_gate', policyId: input.policy.policyId, status: missingRequiredGates.length > 0 || failedRequiredGates.length > 0 ? 'non_compliant' : 'compliant', title: 'Required Gate Compliance', description: 'Every required governance gate must be evaluated and must not fail.', evidence: deduplicateGovernanceEvidence(failedRequiredGates.flatMap((gate) => gate.evidence)), required: true, affectsDecision: missingRequiredGates.length > 0 || failedRequiredGates.length > 0 }),
    finding({ checkId: 'safety', policyId: input.policy.policyId, status: safetyGate === undefined ? 'unknown' : safetyGate.status === 'blocked' || safetyGate.status === 'fail' ? 'non_compliant' : safetyGate.status === 'warn' ? 'partially_compliant' : 'compliant', title: 'Safety Compliance', description: 'Safety governance gate must not expose critical concerns.', evidence: safetyGate?.evidence ?? [], required: input.policy.requiredGateIds.includes('safety'), affectsDecision: safetyGate?.status === 'blocked' || safetyGate?.status === 'fail', critical: safetyGate?.status === 'blocked' }),
    finding({ checkId: 'confidence', policyId: input.policy.policyId, status: confidenceGate === undefined ? 'unknown' : confidenceGate.status === 'fail' ? 'non_compliant' : confidenceGate.status === 'warn' ? 'partially_compliant' : 'compliant', title: 'Confidence Compliance', description: 'Confidence governance gate must satisfy policy threshold handling.', evidence: confidenceGate?.evidence ?? [], required: input.policy.requiredGateIds.includes('confidence'), affectsDecision: confidenceGate?.status === 'fail' }),
    finding({ checkId: 'evidence', policyId: input.policy.policyId, status: evidenceGate === undefined ? 'unknown' : evidenceGate.status === 'fail' ? 'non_compliant' : evidenceGate.status === 'warn' ? 'partially_compliant' : 'compliant', title: 'Evidence Compliance', description: 'Governance conclusions must carry safe evidence.', evidence: evidenceGate?.evidence ?? input.evidence ?? [], required: input.policy.thresholds.requireEvidence, affectsDecision: evidenceGate?.status === 'fail' || evidenceGate?.status === 'warn' }),
    finding({ checkId: 'serialization', policyId: input.policy.policyId, status: serializationGate === undefined ? 'unknown' : serializationGate.status === 'fail' ? 'non_compliant' : serializationGate.status === 'warn' ? 'partially_compliant' : 'compliant', title: 'Serialization Compliance', description: 'Governance-relevant outputs must be JSON-safe.', evidence: serializationGate?.evidence ?? [], required: input.policy.thresholds.requireSerializationSafety, affectsDecision: serializationGate?.status === 'fail' }),
    finding({ checkId: 'report_readiness', policyId: input.policy.policyId, status: reportGate === undefined ? 'unknown' : reportGate.status === 'fail' ? 'non_compliant' : reportGate.status === 'warn' ? 'partially_compliant' : 'compliant', title: 'Report Readiness Compliance', description: 'ExecutionReport must be governance-ready when required.', evidence: reportGate?.evidence ?? [], required: input.policy.thresholds.requireExecutionReport, affectsDecision: reportGate?.status === 'fail' }),
    finding({ checkId: 'architecture_boundary', policyId: input.policy.policyId, status: architectureGate?.status === 'pass' ? 'compliant' : 'non_compliant', title: 'Architecture Boundary Compliance', description: 'Governance must preserve architecture boundaries.', evidence: architectureGate?.evidence ?? [], required: true, affectsDecision: architectureGate?.status !== 'pass', critical: architectureGate?.status === 'blocked' || criticalRisk }),
    finding({ checkId: 'approval', policyId: input.policy.policyId, status: finalGate === undefined ? 'unknown' : finalGate.status === 'blocked' || finalGate.status === 'fail' ? 'non_compliant' : finalGate.status === 'warn' ? 'partially_compliant' : 'compliant', title: 'Approval Compliance', description: 'Final gate-level approval signal must be acceptable.', evidence: finalGate?.evidence ?? [], required: true, affectsDecision: finalGate?.status === 'blocked' || finalGate?.status === 'fail', critical: finalGate?.status === 'blocked' }),
  ].sort(byComplianceOrder));
};

export const checkGovernanceCompliance = (input: ComplianceCheckInput): ComplianceCheckResult => {
  const findings = buildComplianceFindings(input);
  const warnings = Object.freeze(findings.filter((item) => item.status === 'partially_compliant' || item.status === 'unknown').map(warningFromFinding));
  const errors = Object.freeze(findings.filter((item) => item.status === 'non_compliant').map(errorFromFinding));
  const evidenceOutput = deduplicateGovernanceEvidence(findings.flatMap((item) => item.evidence));
  return Object.freeze({ findings, warnings, errors, evidence: evidenceOutput });
};

export const createComplianceChecker = (): ComplianceChecker => Object.freeze({
  check: checkGovernanceCompliance,
});
