import type { ArchitectureDecision, DecisionAlternative, DecisionStatus, DecisionConsequence } from './types.js';
import { TRADEOFF_DECISION_SCHEMA_VERSION, deterministicDecisionId } from './types.js';

export interface DecisionRepository {
  save(decision: ArchitectureDecision): Promise<void>;
  load(decisionId: string): Promise<ArchitectureDecision | null>;
  listByProject(projectId: string): Promise<readonly ArchitectureDecision[]>;
  updateStatus(decisionId: string, status: DecisionStatus, timestamp: string): Promise<ArchitectureDecision | null>;
  delete(decisionId: string): Promise<boolean>;
}

export type CreateDecisionInput = Readonly<{
  projectId: string;
  title: string;
  rationale: string;
  alternatives?: readonly DecisionAlternativeInput[];
  consequences?: readonly DecisionConsequence[];
  confidence?: number;
  evidence?: readonly string[];
  supersedes?: string;
  tags?: readonly string[];
  timestamp?: string;
}>;

export type DecisionAlternativeInput = Readonly<{
  name: string;
  description: string;
  pros?: readonly string[];
  cons?: readonly string[];
}>;

export interface ArchitectureDecisionService {
  createDecision(input: CreateDecisionInput): Promise<ArchitectureDecision>;
  getDecision(decisionId: string): Promise<ArchitectureDecision | null>;
  listByProject(projectId: string): Promise<readonly ArchitectureDecision[]>;
}

export const createDecisionService = (
  repo: DecisionRepository,
): ArchitectureDecisionService => {
  const createDecision = async (input: CreateDecisionInput): Promise<ArchitectureDecision> => {
    const timestamp = input.timestamp ?? new Date().toISOString();
    const decisionId = deterministicDecisionId(input.projectId, input.title);

    const alternatives: readonly DecisionAlternative[] = input.alternatives
      ? Object.freeze(input.alternatives.map((alt, i) =>
          Object.freeze({
            alternativeId: `alt.${decisionId}.${i + 1}`,
            name: alt.name.trim(),
            description: alt.description.trim(),
            pros: alt.pros ? Object.freeze([...alt.pros]) : Object.freeze([]),
            cons: alt.cons ? Object.freeze([...alt.cons]) : Object.freeze([]),
            scores: Object.freeze([]),
          } as DecisionAlternative),
        ))
      : Object.freeze([]);

    const decision: ArchitectureDecision = Object.freeze({
      schemaVersion: TRADEOFF_DECISION_SCHEMA_VERSION,
      decisionId,
      projectId: input.projectId,
      title: input.title.trim(),
      status: 'proposed',
      rationale: input.rationale.trim(),
      alternatives,
      consequences: input.consequences ? Object.freeze([...input.consequences]) : Object.freeze([]),
      confidence: input.confidence ?? 0.5,
      evidence: input.evidence ? Object.freeze([...input.evidence]) : Object.freeze([]),
      version: 1,
      supersedes: input.supersedes,
      tags: input.tags ? Object.freeze([...input.tags]) : Object.freeze([]),
      createdAt: timestamp,
      updatedAt: timestamp,
      metadata: Object.freeze({}),
    });
    await repo.save(decision);
    return decision;
  };

  const getDecision = async (decisionId: string): Promise<ArchitectureDecision | null> => {
    return repo.load(decisionId);
  };

  const listByProject = async (projectId: string): Promise<readonly ArchitectureDecision[]> => {
    return repo.listByProject(projectId);
  };

  return Object.freeze({
    createDecision,
    getDecision,
    listByProject,
  }) satisfies ArchitectureDecisionService;
};
