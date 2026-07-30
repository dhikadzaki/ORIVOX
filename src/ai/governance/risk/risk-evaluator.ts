import type { GovernanceCategory, GovernanceError, GovernanceEvidence, GovernanceFinding, GovernanceRiskLevel, GovernanceWarning, QualityGateResult, ResolvedGovernancePolicy, RiskAssessment } from '../models/index.js';
import { deduplicateGovernanceEvidence } from '../evidence/index.js';
import { governanceRiskOrderOf } from './risk-order.js';

export type RiskEvaluationInput = Readonly<{
  gateResults: readonly QualityGateResult[];
  findings?: readonly GovernanceFinding[];
  policy: ResolvedGovernancePolicy;
}>;

export type RiskEvaluationResult = Readonly<{
  risks: readonly RiskAssessment[];
  warnings: readonly GovernanceWarning[];
  errors: readonly GovernanceError[];
  evidence: readonly GovernanceEvidence[];
}>;

export type RiskEvaluator = Readonly<{
  evaluate: (input: RiskEvaluationInput) => RiskEvaluationResult;
}>;

const riskLevelFromGate = (gate: QualityGateResult): GovernanceRiskLevel => {
  if (gate.status === 'blocked') return 'critical';
  if (gate.status === 'fail') return 'high';
  if (gate.status === 'warn') return 'medium';
  if (gate.status === 'pass') return gate.required ? 'low' : 'none';
  return 'none';
};

const titleForRisk = (gate: QualityGateResult, level: GovernanceRiskLevel): string =>
  `${gate.name} ${level === 'none' ? 'has no material risk' : `has ${level} risk`}`;

const riskFromGate = (gate: QualityGateResult): RiskAssessment => {
  const level = riskLevelFromGate(gate);
  return Object.freeze({
    id: `risk.${gate.category}.${gate.gateId}`,
    category: gate.category,
    level,
    title: titleForRisk(gate, level),
    description: gate.message,
    evidence: Object.freeze([...gate.evidence]),
    ...(level === 'high' || level === 'critical' ? { mitigation: 'Review the related governance gate evidence before downstream use.' } : {}),
    requiresReview: level === 'high' || (level === 'medium' && gate.required),
    affectsDecision: level === 'high' || level === 'critical' || (level === 'medium' && gate.required),
    relatedGateIds: Object.freeze([gate.gateId]),
    relatedFindingIds: Object.freeze([...gate.findings]),
    metadata: Object.freeze({ gateStatus: gate.status, required: gate.required }),
  });
};

const byRiskOrder = (left: RiskAssessment, right: RiskAssessment): number =>
  governanceRiskOrderOf(left.category) - governanceRiskOrderOf(right.category) || left.id.localeCompare(right.id);

const warningFromRisk = (risk: RiskAssessment): GovernanceWarning => Object.freeze({
  code: `GOVERNANCE_RISK_${risk.category.toUpperCase()}_${risk.level.toUpperCase()}`,
  category: risk.category,
  severity: risk.level === 'critical' ? 'high' : risk.level === 'none' ? 'info' : risk.level,
  message: risk.description,
  evidence: risk.evidence,
});

const errorFromRisk = (risk: RiskAssessment): GovernanceError => Object.freeze({
  code: `GOVERNANCE_RISK_${risk.category.toUpperCase()}_${risk.level.toUpperCase()}`,
  category: risk.category,
  severity: risk.level === 'none' ? 'info' : risk.level,
  message: risk.description,
  recoverable: true,
  evidence: risk.evidence,
});

const riskFromFinding = (finding: GovernanceFinding): RiskAssessment => Object.freeze({
  id: `risk.${finding.category}.finding.${finding.id}`,
  category: finding.category as GovernanceCategory,
  level: finding.severity === 'critical' ? 'critical' : finding.severity === 'high' ? 'high' : finding.severity === 'medium' ? 'medium' : finding.severity === 'low' ? 'low' : 'none',
  title: finding.title,
  description: finding.description,
  evidence: finding.evidence,
  ...(finding.severity === 'critical' || finding.severity === 'high' ? { mitigation: finding.recommendation ?? 'Review governance finding before downstream use.' } : {}),
  requiresReview: finding.severity === 'high' || finding.severity === 'critical',
  affectsDecision: finding.affectsDecision,
  relatedGateIds: finding.relatedGateIds,
  relatedFindingIds: Object.freeze([finding.id]),
  metadata: finding.metadata,
});

export const evaluateGovernanceRisk = (input: RiskEvaluationInput): RiskEvaluationResult => {
  const risks = Object.freeze([
    ...input.gateResults.map(riskFromGate),
    ...(input.findings ?? []).map(riskFromFinding),
  ].sort(byRiskOrder));
  const warnings = Object.freeze(risks.filter((risk) => risk.level === 'medium').map(warningFromRisk));
  const errors = Object.freeze(risks.filter((risk) => risk.level === 'high' || risk.level === 'critical').map(errorFromRisk));
  const evidence = deduplicateGovernanceEvidence(risks.flatMap((risk) => risk.evidence));
  return Object.freeze({ risks, warnings, errors, evidence });
};

export const createRiskEvaluator = (): RiskEvaluator => Object.freeze({
  evaluate: evaluateGovernanceRisk,
});
