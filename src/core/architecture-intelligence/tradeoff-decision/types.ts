export const TRADEOFF_DECISION_SCHEMA_VERSION = '1.0';

export type DecisionStatus = 'proposed' | 'reviewed' | 'approved' | 'rejected' | 'superseded';

export const DECISION_STATUSES = Object.freeze([
  'proposed', 'reviewed', 'approved', 'rejected', 'superseded',
] as const satisfies readonly DecisionStatus[]);

export type Criterion = Readonly<{
  criterionId: string;
  projectId: string;
  name: string;
  description: string;
  weight: CriterionWeight;
  category: string;
}>;

export type CriterionWeight = Readonly<{
  value: number;
  rationale: string;
  source?: string;
}>;

export type Score = Readonly<{
  scoreId: string;
  criterionId: string;
  value: number;
  rationale: string;
  evidence: readonly ScoreEvidence[];
}>;

export type ScoreEvidence = Readonly<{
  description: string;
  sourceRef?: string;
  confidence: number;
}>;

export type DecisionTradeoffPoint = Readonly<{
  pointId: string;
  projectId: string;
  decisionId: string;
  attributeA: string;
  attributeB: string;
  description: string;
  impact: string;
  mitigation?: string;
}>;

export type DecisionSensitivityPoint = Readonly<{
  pointId: string;
  projectId: string;
  decisionId: string;
  parameter: string;
  variation: string;
  impact: string;
  threshold?: string;
}>;

export type RiskFactor = Readonly<{
  factorId: string;
  projectId: string;
  decisionId: string;
  description: string;
  likelihood: 'very_low' | 'low' | 'medium' | 'high' | 'very_high';
  impact: 'negligible' | 'minor' | 'moderate' | 'major' | 'critical';
  mitigation?: string;
}>;

export type ArchitectureDecision = Readonly<{
  schemaVersion: typeof TRADEOFF_DECISION_SCHEMA_VERSION;
  decisionId: string;
  projectId: string;
  title: string;
  status: DecisionStatus;
  rationale: string;
  alternatives: readonly DecisionAlternative[];
  consequences: readonly DecisionConsequence[];
  confidence: number;
  evidence: readonly string[];
  version: number;
  supersedes?: string;
  tags: readonly string[];
  createdAt: string;
  updatedAt: string;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

export type DecisionAlternative = Readonly<{
  alternativeId: string;
  name: string;
  description: string;
  pros: readonly string[];
  cons: readonly string[];
  scores: readonly Score[];
}>;

export type DecisionConsequence = Readonly<{
  description: string;
  type: 'positive' | 'negative' | 'neutral';
  impactedAttribute?: string;
}>;

export type ADR = Readonly<{
  title: string;
  status: DecisionStatus;
  context: string;
  decision: string;
  consequences: readonly string[];
  alternatives: readonly DecisionAlternative[];
}>;

export type DecisionComparison = Readonly<{
  comparisonId: string;
  decisionIdA: string;
  decisionIdB: string;
  similarities: readonly string[];
  differences: readonly string[];
  conflictResolved: boolean;
}>;

export type WeightedScoring = Readonly<{
  scoringId: string;
  decisionId: string;
  criteria: readonly Criterion[];
  scores: readonly Score[];
  totalScore: number;
  normalizedScore: number;
}>;

export type QualitativeComparison = Readonly<{
  comparisonId: string;
  alternativeA: string;
  alternativeB: string;
  strengths: readonly string[];
  weaknesses: readonly string[];
  verdict: string;
}>;

export type SensitivityAnalysis = Readonly<{
  analysisId: string;
  decisionId: string;
  points: readonly DecisionSensitivityPoint[];
  recommendation: string;
}>;

export type Disagreement = Readonly<{
  disagreementId: string;
  projectId: string;
  decisionId: string;
  stakeholderId: string;
  reason: string;
  proposedAlternative: string;
  resolved: boolean;
  resolution?: string;
}>;

const sanitizeSegment = (value: string): string => {
  const normalized = value.trim().toLowerCase().replace(/[^a-z0-9]+/gu, '.').replace(/^\.+|\.+$/gu, '');
  return normalized.length > 0 ? normalized : 'ref';
};

export const deterministicDecisionId = (projectId: string, title: string): string =>
  `dec.${sanitizeSegment(projectId)}.${sanitizeSegment(title)}`;

export const deterministicCriterionId = (projectId: string, name: string): string =>
  `dec.criterion.${sanitizeSegment(projectId)}.${sanitizeSegment(name)}`;

export const deterministicDecisionTradeoffPointId = (projectId: string, index: number): string =>
  `dec.tradeoff.${sanitizeSegment(projectId)}.${index.toString().padStart(3, '0')}`;

export const deterministicDecisionSensitivityPointId = (projectId: string, index: number): string =>
  `dec.sensitivity.${sanitizeSegment(projectId)}.${index.toString().padStart(3, '0')}`;

export const deterministicRiskFactorId = (projectId: string, index: number): string =>
  `dec.risk.${sanitizeSegment(projectId)}.${index.toString().padStart(3, '0')}`;

export const deterministicDisagreementId = (projectId: string, index: number): string =>
  `dec.disagreement.${sanitizeSegment(projectId)}.${index.toString().padStart(3, '0')}`;
