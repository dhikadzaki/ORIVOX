export const RECOMMENDATION_SCHEMA_VERSION = '1.0';

export type CandidateStatus = 'draft' | 'under_review' | 'accepted' | 'rejected' | 'superseded';

export const CANDIDATE_STATUSES = Object.freeze([
  'draft', 'under_review', 'accepted', 'rejected', 'superseded',
] as const satisfies readonly CandidateStatus[]);

export type ArchitectureCandidate = Readonly<{
  schemaVersion: typeof RECOMMENDATION_SCHEMA_VERSION;
  candidateId: string;
  projectId: string;
  name: string;
  description: string;
  style: string;
  patterns: readonly string[];
  components: readonly string[];
  dataStrategy: string;
  integrationStrategy: string;
  deploymentStrategy: string;
  securityStrategy: string;
  qualityImpacts: readonly string[];
  benefits: readonly string[];
  liabilities: readonly string[];
  risks: readonly string[];
  assumptions: readonly string[];
  constraints: readonly string[];
  evidence: readonly string[];
  status: CandidateStatus;
  score?: number;
  tags: readonly string[];
  version: number;
  createdAt: string;
  updatedAt: string;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

export type RecommendationRequest = Readonly<{
  requestId: string;
  projectId: string;
  context: string;
  constraints: readonly string[];
  qualityGoals: readonly string[];
  preferences: Readonly<Record<string, number>>;
  tags: readonly string[];
  createdAt: string;
}>;

export type RecommendationResult = Readonly<{
  resultId: string;
  requestId: string;
  candidates: readonly ArchitectureCandidate[];
  diversityScore: number;
  evidenceCompleteness: number;
  generatedAt: string;
}>;

export type ArchitectureStyleSelector = Readonly<{
  selectorId: string;
  projectId: string;
  styles: readonly string[];
  rationale: string;
  contraindications: readonly string[];
  confidence: number;
}>;

export type PatternSelector = Readonly<{
  selectorId: string;
  projectId: string;
  patterns: readonly string[];
  rationale: string;
  contraindications: readonly string[];
  confidence: number;
}>;

export type TacticSelector = Readonly<{
  selectorId: string;
  projectId: string;
  tactics: readonly string[];
  rationale: string;
  confidence: number;
}>;

export type Contraindication = Readonly<{
  contraindicationId: string;
  projectId: string;
  item: string;
  reason: string;
  severity: 'critical' | 'major' | 'minor';
  source: string;
}>;

export type OverengineeringDetector = Readonly<{
  detectionId: string;
  projectId: string;
  candidateId: string;
  description: string;
  complexityRatio: number;
  recommendation: string;
}>;

export type UnderengineeringDetector = Readonly<{
  detectionId: string;
  projectId: string;
  candidateId: string;
  description: string;
  gapDescription: string;
  recommendation: string;
}>;

export type DiversityCheck = Readonly<{
  checkId: string;
  projectId: string;
  candidateIds: readonly string[];
  diversityScore: number;
  dimensions: readonly string[];
  overlaps: readonly string[];
}>;

export type EvidenceCompletenessCheck = Readonly<{
  checkId: string;
  projectId: string;
  candidateId: string;
  coveredAreas: readonly string[];
  missingAreas: readonly string[];
  completenessScore: number;
}>;

const sanitizeSegment = (value: string): string => {
  const normalized = value.trim().toLowerCase().replace(/[^a-z0-9]+/gu, '.').replace(/^\.+|\.+$/gu, '');
  return normalized.length > 0 ? normalized : 'ref';
};

export const deterministicArchitectureCandidateId = (projectId: string, name: string): string =>
  `rec.arch.${sanitizeSegment(projectId)}.${sanitizeSegment(name)}`;

export const deterministicRecommendationRequestId = (projectId: string, index: number): string =>
  `rec.request.${sanitizeSegment(projectId)}.${index.toString().padStart(3, '0')}`;

export const deterministicContraindicationId = (projectId: string, index: number): string =>
  `rec.contraindication.${sanitizeSegment(projectId)}.${index.toString().padStart(3, '0')}`;

export const deterministicDiversityCheckId = (projectId: string, index: number): string =>
  `rec.diversity.${sanitizeSegment(projectId)}.${index.toString().padStart(3, '0')}`;

export const deterministicEvidenceCheckId = (projectId: string, index: number): string =>
  `rec.evidence.${sanitizeSegment(projectId)}.${index.toString().padStart(3, '0')}`;
