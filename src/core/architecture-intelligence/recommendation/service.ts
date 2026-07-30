import type { ArchitectureCandidate, CandidateStatus } from './types.js';
import { RECOMMENDATION_SCHEMA_VERSION, deterministicArchitectureCandidateId } from './types.js';

export interface CandidateRepository {
  save(candidate: ArchitectureCandidate): Promise<void>;
  load(candidateId: string): Promise<ArchitectureCandidate | null>;
  listByProject(projectId: string): Promise<readonly ArchitectureCandidate[]>;
  updateStatus(candidateId: string, status: CandidateStatus, timestamp: string): Promise<ArchitectureCandidate | null>;
  delete(candidateId: string): Promise<boolean>;
}

export type CreateRecommendationInput = Readonly<{
  projectId: string;
  name: string;
  description: string;
  style: string;
  patterns?: readonly string[];
  components?: readonly string[];
  dataStrategy?: string;
  integrationStrategy?: string;
  deploymentStrategy?: string;
  securityStrategy?: string;
  qualityImpacts?: readonly string[];
  benefits?: readonly string[];
  liabilities?: readonly string[];
  risks?: readonly string[];
  assumptions?: readonly string[];
  constraints?: readonly string[];
  evidence?: readonly string[];
  tags?: readonly string[];
  timestamp?: string;
}>;

export interface RecommendationService {
  createCandidate(input: CreateRecommendationInput): Promise<ArchitectureCandidate>;
  getCandidate(candidateId: string): Promise<ArchitectureCandidate | null>;
  listByProject(projectId: string): Promise<readonly ArchitectureCandidate[]>;
}

export const createRecommendationService = (
  repo: CandidateRepository,
): RecommendationService => {
  const createCandidate = async (input: CreateRecommendationInput): Promise<ArchitectureCandidate> => {
    const timestamp = input.timestamp ?? new Date().toISOString();
    const candidateId = deterministicArchitectureCandidateId(input.projectId, input.name);
    const candidate: ArchitectureCandidate = Object.freeze({
      schemaVersion: RECOMMENDATION_SCHEMA_VERSION,
      candidateId,
      projectId: input.projectId,
      name: input.name.trim(),
      description: input.description.trim(),
      style: input.style.trim(),
      patterns: input.patterns ? Object.freeze([...input.patterns]) : Object.freeze([]),
      components: input.components ? Object.freeze([...input.components]) : Object.freeze([]),
      dataStrategy: input.dataStrategy ?? '',
      integrationStrategy: input.integrationStrategy ?? '',
      deploymentStrategy: input.deploymentStrategy ?? '',
      securityStrategy: input.securityStrategy ?? '',
      qualityImpacts: input.qualityImpacts ? Object.freeze([...input.qualityImpacts]) : Object.freeze([]),
      benefits: input.benefits ? Object.freeze([...input.benefits]) : Object.freeze([]),
      liabilities: input.liabilities ? Object.freeze([...input.liabilities]) : Object.freeze([]),
      risks: input.risks ? Object.freeze([...input.risks]) : Object.freeze([]),
      assumptions: input.assumptions ? Object.freeze([...input.assumptions]) : Object.freeze([]),
      constraints: input.constraints ? Object.freeze([...input.constraints]) : Object.freeze([]),
      evidence: input.evidence ? Object.freeze([...input.evidence]) : Object.freeze([]),
      status: 'draft',
      tags: input.tags ? Object.freeze([...input.tags]) : Object.freeze([]),
      version: 1,
      createdAt: timestamp,
      updatedAt: timestamp,
      metadata: Object.freeze({}),
    });
    await repo.save(candidate);
    return candidate;
  };

  const getCandidate = async (candidateId: string): Promise<ArchitectureCandidate | null> => {
    return repo.load(candidateId);
  };

  const listByProject = async (projectId: string): Promise<readonly ArchitectureCandidate[]> => {
    return repo.listByProject(projectId);
  };

  return Object.freeze({
    createCandidate,
    getCandidate,
    listByProject,
  }) satisfies RecommendationService;
};
