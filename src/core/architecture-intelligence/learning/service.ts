import type { Feedback, LearningCandidate, KnowledgeUpdateProposal, FeedbackSource, FeedbackType, LearningCandidateStatus } from './types.js';
import { LEARNING_SCHEMA_VERSION, deterministicFeedbackId, deterministicCandidateId } from './types.js';

export interface LearningRepository {
  saveFeedback(feedback: Feedback): Promise<void>;
  loadFeedback(feedbackId: string): Promise<Feedback | null>;
  listFeedback(projectId: string): Promise<readonly Feedback[]>;
  saveCandidate(candidate: LearningCandidate): Promise<void>;
  loadCandidate(candidateId: string): Promise<LearningCandidate | null>;
  listCandidates(projectId: string): Promise<readonly LearningCandidate[]>;
  saveProposal(proposal: KnowledgeUpdateProposal): Promise<void>;
  loadProposal(proposalId: string): Promise<KnowledgeUpdateProposal | null>;
  listProposals(projectId: string): Promise<readonly KnowledgeUpdateProposal[]>;
}

export type SubmitFeedbackInput = Readonly<{
  projectId: string;
  source: FeedbackSource;
  type: FeedbackType;
  content: string;
  targetArtifactId: string;
  timestamp?: string;
}>;

export type CreateLearningCandidateInput = Readonly<{
  projectId: string;
  content: string;
  evidence: string;
  confidence?: number;
  source: FeedbackSource;
  status?: LearningCandidateStatus;
  timestamp?: string;
}>;

export interface LearningService {
  submitFeedback(input: SubmitFeedbackInput): Promise<Feedback>;
  createCandidate(input: CreateLearningCandidateInput): Promise<LearningCandidate>;
  promoteCandidate(candidateId: string): Promise<LearningCandidate>;
  listFeedback(projectId: string): Promise<readonly Feedback[]>;
  listCandidates(projectId: string): Promise<readonly LearningCandidate[]>;
}

export const createLearningService = (
  repo: LearningRepository,
): LearningService => {
  const submitFeedback = async (input: SubmitFeedbackInput): Promise<Feedback> => {
    const timestamp = input.timestamp ?? new Date().toISOString();
    const existing = await repo.listFeedback(input.projectId);
    const feedbackId = deterministicFeedbackId(input.projectId, existing.length + 1);
    const feedback: Feedback = Object.freeze({
      schemaVersion: LEARNING_SCHEMA_VERSION,
      feedbackId,
      source: input.source,
      type: input.type,
      content: input.content.trim(),
      targetArtifactId: input.targetArtifactId,
      timestamp,
      metadata: Object.freeze({}),
    });
    await repo.saveFeedback(feedback);
    return feedback;
  };

  const createCandidate = async (input: CreateLearningCandidateInput): Promise<LearningCandidate> => {
    const timestamp = input.timestamp ?? new Date().toISOString();
    const existing = await repo.listCandidates(input.projectId);
    const candidateId = deterministicCandidateId(input.projectId, existing.length + 1);
    const candidate: LearningCandidate = Object.freeze({
      schemaVersion: LEARNING_SCHEMA_VERSION,
      candidateId,
      content: input.content.trim(),
      evidence: input.evidence.trim(),
      confidence: input.confidence ?? 0,
      source: input.source,
      status: input.status ?? 'proposed',
      createdAt: timestamp,
      updatedAt: timestamp,
      metadata: Object.freeze({}),
    });
    await repo.saveCandidate(candidate);
    return candidate;
  };

  const promoteCandidate = async (candidateId: string): Promise<LearningCandidate> => {
    const existing = await repo.loadCandidate(candidateId);
    if (!existing) throw new Error(`Candidate not found: ${candidateId}`);
    const updated: LearningCandidate = Object.freeze({
      ...existing,
      status: 'promoted',
      updatedAt: new Date().toISOString(),
    });
    await repo.saveCandidate(updated);
    return updated;
  };

  const listFeedback = async (projectId: string): Promise<readonly Feedback[]> => {
    return repo.listFeedback(projectId);
  };

  const listCandidates = async (projectId: string): Promise<readonly LearningCandidate[]> => {
    return repo.listCandidates(projectId);
  };

  return Object.freeze({ submitFeedback, createCandidate, promoteCandidate, listFeedback, listCandidates }) satisfies LearningService;
};
