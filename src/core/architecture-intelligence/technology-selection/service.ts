import type { TechnologyCandidate, TechnologyDecision, TechCategory, MaturityLevel } from './types.js';
import { TECHNOLOGY_SELECTION_SCHEMA_VERSION, deterministicTechnologyCandidateId, deterministicTechnologyDecisionId } from './types.js';
import type { CompatibilityMatrix, LockInAnalysis, TechnologyComparison, ConstraintMatch, RequirementMatch, QualityAttributeMatch, RejectedTechnology } from './types.js';

export interface TechnologyRepository {
  saveCandidate(candidate: TechnologyCandidate): Promise<void>;
  loadCandidate(candidateId: string): Promise<TechnologyCandidate | null>;
  listCandidates(projectId: string): Promise<readonly TechnologyCandidate[]>;
  saveDecision(decision: TechnologyDecision): Promise<void>;
  loadDecision(decisionId: string): Promise<TechnologyDecision | null>;
  listDecisions(projectId: string): Promise<readonly TechnologyDecision[]>;
}

export type CreateTechnologyCandidateInput = Readonly<{
  projectId: string;
  name: string;
  category: TechCategory;
  capability: string;
  maturity: MaturityLevel;
  compatibility: CompatibilityMatrix;
  licensing: string;
  operationalComplexity: ComplexityRating;
  securityPosture: SecurityAssessment;
  ecosystemRisk: RiskLevel;
  vendorRisk: RiskLevel;
  skillAvailability: SkillAvailability;
  tags?: readonly string[];
  timestamp?: string;
}>;

type ComplexityRating = 'very_low' | 'low' | 'medium' | 'high' | 'very_high';
type RiskLevel = 'very_low' | 'low' | 'medium' | 'high' | 'very_high' | 'critical';
type SecurityAssessment = Readonly<{
  vulnerabilityScore: number;
  complianceLevel: string;
  auditTrail: boolean;
  encryptionStandard: string;
  lastAssessment: string;
  findings: readonly string[];
}>;
type SkillAvailability = Readonly<{
  internalCount: number;
  marketAvailability: SkillMarketAvailability;
  trainingRequired: boolean;
  estimatedRampUpWeeks: number;
  externalHireDifficulty: DifficultyLevel;
}>;
type SkillMarketAvailability = 'abundant' | 'moderate' | 'scarce' | 'very_scarce';
type DifficultyLevel = 'easy' | 'moderate' | 'hard' | 'very_hard';

export type CreateTechnologyDecisionInput = Readonly<{
  projectId: string;
  selectedCandidateId: string;
  rejectedCandidates: readonly RejectedTechnology[];
  comparison: TechnologyComparison;
  rationale: string;
  constraints?: readonly ConstraintMatch[];
  requirementMatches?: readonly RequirementMatch[];
  qualityAttributeMatches?: readonly QualityAttributeMatch[];
  lockInAnalysis: LockInAnalysis;
  timestamp?: string;
}>;

export interface TechnologySelectionService {
  registerCandidate(input: CreateTechnologyCandidateInput): Promise<TechnologyCandidate>;
  selectTechnology(input: CreateTechnologyDecisionInput): Promise<TechnologyDecision>;
  listCandidates(projectId: string): Promise<readonly TechnologyCandidate[]>;
  listDecisions(projectId: string): Promise<readonly TechnologyDecision[]>;
}

export const createTechnologySelectionService = (
  repo: TechnologyRepository,
): TechnologySelectionService => {
  const registerCandidate = async (input: CreateTechnologyCandidateInput): Promise<TechnologyCandidate> => {
    const timestamp = input.timestamp ?? new Date().toISOString();
    const candidateId = deterministicTechnologyCandidateId(input.projectId, input.name);
    const candidate: TechnologyCandidate = Object.freeze({
      schemaVersion: TECHNOLOGY_SELECTION_SCHEMA_VERSION,
      candidateId,
      projectId: input.projectId,
      name: input.name.trim(),
      category: input.category,
      capability: input.capability.trim(),
      maturity: input.maturity,
      lifecycle: 'evaluation',
      compatibility: Object.freeze({ ...input.compatibility, platformCompatibility: Object.freeze([...input.compatibility.platformCompatibility]), dependencyConflicts: Object.freeze([...input.compatibility.dependencyConflicts]), versionRequirements: Object.freeze({ ...input.compatibility.versionRequirements }) }),
      licensing: input.licensing.trim(),
      operationalComplexity: input.operationalComplexity,
      securityPosture: Object.freeze({ ...input.securityPosture, findings: Object.freeze([...input.securityPosture.findings]) }),
      ecosystemRisk: input.ecosystemRisk,
      vendorRisk: input.vendorRisk,
      skillAvailability: Object.freeze({ ...input.skillAvailability }),
      tags: input.tags ? Object.freeze([...input.tags]) : Object.freeze([]),
      version: 1,
      createdAt: timestamp,
      updatedAt: timestamp,
      metadata: Object.freeze({}),
    });
    await repo.saveCandidate(candidate);
    return candidate;
  };

  const selectTechnology = async (input: CreateTechnologyDecisionInput): Promise<TechnologyDecision> => {
    const timestamp = input.timestamp ?? new Date().toISOString();
    const all = await repo.listDecisions(input.projectId);
    const decisionId = deterministicTechnologyDecisionId(input.projectId, all.length + 1);
    const decision: TechnologyDecision = Object.freeze({
      schemaVersion: TECHNOLOGY_SELECTION_SCHEMA_VERSION,
      decisionId,
      projectId: input.projectId,
      selectedCandidateId: input.selectedCandidateId,
      rejectedCandidates: Object.freeze(input.rejectedCandidates.map(r => Object.freeze({ ...r, rejectionReasons: Object.freeze([...r.rejectionReasons]) }))),
      comparison: Object.freeze({ ...input.comparison, candidates: Object.freeze([...input.comparison.candidates]), decisionMatrix: Object.freeze({ ...input.comparison.decisionMatrix }), weightedScores: Object.freeze({ ...input.comparison.weightedScores }), ranking: Object.freeze([...input.comparison.ranking]) }),
      rationale: input.rationale.trim(),
      constraints: input.constraints ? Object.freeze(input.constraints.map(c => Object.freeze({ ...c }))) : Object.freeze([]),
      requirementMatches: input.requirementMatches ? Object.freeze(input.requirementMatches.map(m => Object.freeze({ ...m }))) : Object.freeze([]),
      qualityAttributeMatches: input.qualityAttributeMatches ? Object.freeze(input.qualityAttributeMatches.map(m => Object.freeze({ ...m }))) : Object.freeze([]),
      lockInAnalysis: Object.freeze({ ...input.lockInAnalysis, replacementOptions: Object.freeze([...input.lockInAnalysis.replacementOptions]), exitCost: Object.freeze({ ...input.lockInAnalysis.exitCost }) }),
      version: 1,
      createdAt: timestamp,
      updatedAt: timestamp,
      metadata: Object.freeze({}),
    });
    await repo.saveDecision(decision);
    return decision;
  };

  const listCandidates = async (projectId: string): Promise<readonly TechnologyCandidate[]> =>
    repo.listCandidates(projectId);

  const listDecisions = async (projectId: string): Promise<readonly TechnologyDecision[]> =>
    repo.listDecisions(projectId);

  return Object.freeze({ registerCandidate, selectTechnology, listCandidates, listDecisions }) satisfies TechnologySelectionService;
};
