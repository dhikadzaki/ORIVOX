export const TECHNOLOGY_SELECTION_SCHEMA_VERSION = '1.0';

export type TechCategory =
  | 'language' | 'framework' | 'database' | 'message_queue' | 'cache'
  | 'cloud_provider' | 'monitoring' | 'ci_cd' | 'storage' | 'network'
  | 'security_tool' | 'test_tool';

export const TECH_CATEGORIES = Object.freeze([
  'language', 'framework', 'database', 'message_queue', 'cache',
  'cloud_provider', 'monitoring', 'ci_cd', 'storage', 'network',
  'security_tool', 'test_tool',
] as const satisfies readonly TechCategory[]);

export type MaturityLevel = 'emerging' | 'growing' | 'mainstream' | 'declining' | 'end_of_life';

export const MATURITY_LEVELS = Object.freeze([
  'emerging', 'growing', 'mainstream', 'declining', 'end_of_life',
] as const satisfies readonly MaturityLevel[]);

export type LifecycleStage = 'evaluation' | 'trial' | 'adopted' | 'standardized' | 'retiring' | 'retired';

export const LIFECYCLE_STAGES = Object.freeze([
  'evaluation', 'trial', 'adopted', 'standardized', 'retiring', 'retired',
] as const satisfies readonly LifecycleStage[]);

export type TechnologyCandidate = Readonly<{
  schemaVersion: typeof TECHNOLOGY_SELECTION_SCHEMA_VERSION;
  candidateId: string;
  projectId: string;
  name: string;
  category: TechCategory;
  capability: string;
  maturity: MaturityLevel;
  lifecycle: LifecycleStage;
  compatibility: CompatibilityMatrix;
  licensing: string;
  operationalComplexity: ComplexityRating;
  securityPosture: SecurityAssessment;
  ecosystemRisk: RiskLevel;
  vendorRisk: RiskLevel;
  skillAvailability: SkillAvailability;
  tags: readonly string[];
  version: number;
  createdAt: string;
  updatedAt: string;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

export type ComplexityRating = 'very_low' | 'low' | 'medium' | 'high' | 'very_high';

export const COMPLEXITY_RATINGS = Object.freeze([
  'very_low', 'low', 'medium', 'high', 'very_high',
] as const satisfies readonly ComplexityRating[]);

export type RiskLevel = 'very_low' | 'low' | 'medium' | 'high' | 'very_high' | 'critical';

export const RISK_LEVELS = Object.freeze([
  'very_low', 'low', 'medium', 'high', 'very_high', 'critical',
] as const satisfies readonly RiskLevel[]);

export type SecurityAssessment = Readonly<{
  vulnerabilityScore: number;
  complianceLevel: string;
  auditTrail: boolean;
  encryptionStandard: string;
  lastAssessment: string;
  findings: readonly string[];
}>;

export type SkillAvailability = Readonly<{
  internalCount: number;
  marketAvailability: SkillMarketAvailability;
  trainingRequired: boolean;
  estimatedRampUpWeeks: number;
  externalHireDifficulty: DifficultyLevel;
}>;

export type SkillMarketAvailability = 'abundant' | 'moderate' | 'scarce' | 'very_scarce';

export type DifficultyLevel = 'easy' | 'moderate' | 'hard' | 'very_hard';

export type CompatibilityMatrix = Readonly<{
  platformCompatibility: readonly string[];
  versionRequirements: Readonly<Record<string, string>>;
  dependencyConflicts: readonly string[];
  interoperabilityScore: number;
}>;

export type ConstraintMatch = Readonly<{
  constraintId: string;
  constraintType: string;
  satisfied: boolean;
  details: string;
}>;

export type RequirementMatch = Readonly<{
  requirementId: string;
  requirementDescription: string;
  coverage: CoverageLevel;
  gaps: readonly string[];
}>;

export type CoverageLevel = 'full' | 'partial' | 'minimal' | 'none';

export type QualityAttributeMatch = Readonly<{
  attributeId: string;
  attributeName: string;
  impact: PositiveNegative;
  score: number;
  rationale: string;
}>;

export type PositiveNegative = 'positive' | 'neutral' | 'negative';

export type LockInAnalysis = Readonly<{
  vendorLockIn: LockInSeverity;
  technologyLockIn: LockInSeverity;
  migrationDifficulty: DifficultyLevel;
  replacementOptions: readonly string[];
  exitCost: TechCostEstimate;
}>;

export type LockInSeverity = 'none' | 'low' | 'moderate' | 'high' | 'critical';

export type TechCostEstimate = Readonly<{
  licenseCost: number;
  infrastructureCost: number;
  operationalCost: number;
  migrationCost: number;
  trainingCost: number;
  totalCost: number;
  currency: string;
  period: TechCostPeriod;
}>;

export type TechCostPeriod = 'monthly' | 'annual' | 'once';

export type TechnologyDecision = Readonly<{
  schemaVersion: typeof TECHNOLOGY_SELECTION_SCHEMA_VERSION;
  decisionId: string;
  projectId: string;
  selectedCandidateId: string;
  rejectedCandidates: readonly RejectedTechnology[];
  comparison: TechnologyComparison;
  rationale: string;
  constraints: readonly ConstraintMatch[];
  requirementMatches: readonly RequirementMatch[];
  qualityAttributeMatches: readonly QualityAttributeMatch[];
  lockInAnalysis: LockInAnalysis;
  version: number;
  createdAt: string;
  updatedAt: string;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

export type RejectedTechnology = Readonly<{
  candidateId: string;
  name: string;
  rejectionReasons: readonly string[];
  severity: RejectionSeverity;
}>;

export type RejectionSeverity = 'blocker' | 'major' | 'minor' | 'informational';

export type TechnologySelectionRequest = Readonly<{
  requestId: string;
  projectId: string;
  context: string;
  requiredCapabilities: readonly string[];
  preferredCategories: readonly TechCategory[];
  constraints: readonly string[];
  priorityAttributes: readonly string[];
  version: number;
  createdAt: string;
  updatedAt: string;
}>;

export type TechnologyComparison = Readonly<{
  candidates: readonly TechnologyCandidate[];
  decisionMatrix: Readonly<Record<string, number>>;
  weightedScores: Readonly<Record<string, number>>;
  ranking: readonly string[];
}>;

const sanitizeSegment = (value: string): string => {
  const normalized = value.trim().toLowerCase().replace(/[^a-z0-9]+/gu, '.').replace(/^\.+|\.+$/gu, '');
  return normalized.length > 0 ? normalized : 'ref';
};

export const deterministicTechnologyCandidateId = (projectId: string, name: string): string =>
  `tech.candidate.${sanitizeSegment(projectId)}.${sanitizeSegment(name)}`;

export const deterministicTechnologyDecisionId = (projectId: string, index: number): string =>
  `tech.decision.${sanitizeSegment(projectId)}.${index.toString().padStart(3, '0')}`;

export const deterministicSelectionRequestId = (projectId: string, index: number): string =>
  `tech.request.${sanitizeSegment(projectId)}.${index.toString().padStart(3, '0')}`;
