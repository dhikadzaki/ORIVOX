import type { GovernanceCategory } from './governance-category.js';
import type { GovernanceEvidence } from './governance-evidence.js';
import type { RiskAssessmentMetadata } from './governance-metadata.js';

export type GovernanceRiskLevel =
  | 'none'
  | 'low'
  | 'medium'
  | 'high'
  | 'critical';

export type RiskAssessment = Readonly<{
  id: string;
  category: GovernanceCategory;
  level: GovernanceRiskLevel;
  title: string;
  description: string;
  evidence: readonly GovernanceEvidence[];
  mitigation?: string;
  requiresReview: boolean;
  affectsDecision: boolean;
  relatedGateIds: readonly string[];
  relatedFindingIds: readonly string[];
  metadata: RiskAssessmentMetadata;
}>;
