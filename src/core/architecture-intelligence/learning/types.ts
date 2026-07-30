export const LEARNING_SCHEMA_VERSION = '1.0';

export type FeedbackSource = 'human' | 'evaluation' | 'incident' | 'result';

export const FEEDBACK_SOURCES = Object.freeze([
  'human', 'evaluation', 'incident', 'result',
] as const satisfies readonly FeedbackSource[]);

export const isFeedbackSource = (value: unknown): value is FeedbackSource =>
  typeof value === 'string' && FEEDBACK_SOURCES.includes(value as FeedbackSource);

export type FeedbackType = 'correction' | 'suggestion' | 'confirmation' | 'rejection';

export const FEEDBACK_TYPES = Object.freeze([
  'correction', 'suggestion', 'confirmation', 'rejection',
] as const satisfies readonly FeedbackType[]);

export const isFeedbackType = (value: unknown): value is FeedbackType =>
  typeof value === 'string' && FEEDBACK_TYPES.includes(value as FeedbackType);

export type LearningCandidateStatus = 'proposed' | 'validating' | 'validated' | 'rejected' | 'promoted';

export const LEARNING_CANDIDATE_STATUSES = Object.freeze([
  'proposed', 'validating', 'validated', 'rejected', 'promoted',
] as const satisfies readonly LearningCandidateStatus[]);

export const isLearningCandidateStatus = (value: unknown): value is LearningCandidateStatus =>
  typeof value === 'string' && LEARNING_CANDIDATE_STATUSES.includes(value as LearningCandidateStatus);

export type Feedback = Readonly<{
  schemaVersion: typeof LEARNING_SCHEMA_VERSION;
  feedbackId: string;
  source: FeedbackSource;
  type: FeedbackType;
  content: string;
  targetArtifactId: string;
  timestamp: string;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

export type CorrectionRecord = Readonly<{
  correctionId: string;
  feedbackId: string;
  originalValue: string;
  correctedValue: string;
  appliedAt: string;
  appliedBy: string;
}>;

export type OutcomeRecord = Readonly<{
  outcomeId: string;
  source: FeedbackSource;
  description: string;
  successful: boolean;
  measuredAt: string;
  metrics: Readonly<Record<string, number>>;
}>;

export type ArchitectureResult = Readonly<{
  resultId: string;
  outcomeId: string;
  architectureId: string;
  evaluation: string;
  score: number;
}>;

export type ImplementationResult = Readonly<{
  resultId: string;
  outcomeId: string;
  implementationId: string;
  performance: Readonly<Record<string, number>>;
  issues: readonly string[];
}>;

export type IncidentDerivedLearning = Readonly<{
  learningId: string;
  incidentId: string;
  rootCause: string;
  lesson: string;
  recommendation: string;
}>;

export type EvaluationDerivedLearning = Readonly<{
  learningId: string;
  evaluationId: string;
  findings: string;
  insight: string;
}>;

export type HumanDerivedLearning = Readonly<{
  learningId: string;
  feedbackId: string;
  expertId: string;
  insight: string;
}>;

export type LearningCandidate = Readonly<{
  schemaVersion: typeof LEARNING_SCHEMA_VERSION;
  candidateId: string;
  content: string;
  evidence: string;
  confidence: number;
  source: FeedbackSource;
  status: LearningCandidateStatus;
  createdAt: string;
  updatedAt: string;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

export type LearningValidation = Readonly<{
  validationId: string;
  candidateId: string;
  validatedBy: string;
  result: 'confirmed' | 'rejected' | 'inconclusive';
  notes: string;
  validatedAt: string;
}>;

export type DuplicateKnowledgeDetection = Readonly<{
  detectionId: string;
  candidateId: string;
  existingKnowledgeId: string;
  similarity: number;
  action: 'merge' | 'skip' | 'replace';
}>;

export type ConflictingKnowledgeDetection = Readonly<{
  detectionId: string;
  candidateId: string;
  conflictingKnowledgeId: string;
  conflictDescription: string;
  severity: 'low' | 'medium' | 'high';
}>;

export type KnowledgeUpdateProposal = Readonly<{
  schemaVersion: typeof LEARNING_SCHEMA_VERSION;
  proposalId: string;
  targetKnowledge: string;
  changes: string;
  rationale: string;
  evidence: string;
  status: 'draft' | 'reviewing' | 'approved' | 'rejected' | 'applied';
  createdAt: string;
  updatedAt: string;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

export type KnowledgePackageVersion = Readonly<{
  packageId: string;
  version: number;
  description: string;
  changes: readonly string[];
  createdAt: string;
  createdBy: string;
}>;

export type KnowledgeRollback = Readonly<{
  rollbackId: string;
  packageId: string;
  fromVersion: number;
  toVersion: number;
  reason: string;
  rolledBackAt: string;
  rolledBackBy: string;
}>;

export type MemoryToKnowledgePromotion = Readonly<{
  promotionId: string;
  memoryId: string;
  knowledgeId: string;
  provenance: string;
  confidence: number;
  promotedAt: string;
  promotedBy: string;
}>;

export type LearningAudit = Readonly<{
  auditId: string;
  projectId: string;
  totalFeedback: number;
  totalCandidates: number;
  promotedCandidates: number;
  rejectedCandidates: number;
  averageConfidence: number;
  lastUpdated: string;
}>;

const sanitizeSegment = (value: string): string => {
  const normalized = value.trim().toLowerCase().replace(/[^a-z0-9]+/gu, '.').replace(/^\.+|\.+$/gu, '');
  return normalized.length > 0 ? normalized : 'ref';
};

export const deterministicFeedbackId = (projectId: string, index: number): string =>
  `feedback.${sanitizeSegment(projectId)}.${index.toString().padStart(3, '0')}`;

export const deterministicCandidateId = (projectId: string, index: number): string =>
  `candidate.${sanitizeSegment(projectId)}.${index.toString().padStart(3, '0')}`;

export const deterministicProposalId = (projectId: string, index: number): string =>
  `proposal.${sanitizeSegment(projectId)}.${index.toString().padStart(3, '0')}`;

export const deterministicValidationId = (candidateId: string): string =>
  `validation.${sanitizeSegment(candidateId)}`;

export const deterministicPromotionId = (memoryId: string, knowledgeId: string): string =>
  `promotion.${sanitizeSegment(memoryId)}.${sanitizeSegment(knowledgeId)}`;

export const deterministicAuditId = (projectId: string): string =>
  `audit.${sanitizeSegment(projectId)}`;
