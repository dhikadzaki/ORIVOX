import type { GovernanceDecision, GovernanceRiskLevel, RiskAssessment } from '../models/index.js';

const RISK_LEVEL_ORDER: Readonly<Record<GovernanceRiskLevel, number>> = Object.freeze({
  none: 0,
  low: 1,
  medium: 2,
  high: 3,
  critical: 4,
});

export const highestRiskLevel = (risks: readonly RiskAssessment[]): GovernanceRiskLevel => {
  let highest: GovernanceRiskLevel = 'none';
  for (const risk of risks) {
    if (RISK_LEVEL_ORDER[risk.level] > RISK_LEVEL_ORDER[highest]) highest = risk.level;
  }
  return highest;
};

export const decisionFromRisk = (risks: readonly RiskAssessment[]): GovernanceDecision => {
  const highest = highestRiskLevel(risks);
  const insufficientEvidence = risks.some((risk) => risk.affectsDecision && risk.evidence.length === 0);
  const reviewRequired = risks.some((risk) => risk.requiresReview);
  // block is only a governance decision label; this helper never controls runtime execution.
  if (highest === 'critical') return 'block';
  if (insufficientEvidence || reviewRequired) return 'send_to_review';
  if (highest === 'high') return 'reject';
  if (highest === 'medium') return 'allow_with_warnings';
  if (highest === 'low' || highest === 'none') return 'allow';
  return 'no_decision';
};
