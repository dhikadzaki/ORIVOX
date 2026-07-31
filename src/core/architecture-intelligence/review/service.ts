import type { Review, ReviewCategory, ReviewStatus, ReviewFinding, FindingSeverity, FindingResolution, AcceptedRisk, ReviewComparison } from './types.js';
import { REVIEW_SCHEMA_VERSION, deterministicReviewId, deterministicFindingId } from './types.js';

export interface ReviewRepository {
  save(review: Review): Promise<void>;
  load(reviewId: string): Promise<Review | null>;
  listByProject(projectId: string): Promise<readonly Review[]>;
  listByArtifact(artifactId: string): Promise<readonly Review[]>;
  listByStatus(status: ReviewStatus): Promise<readonly Review[]>;
  delete(reviewId: string): Promise<boolean>;
}

export type CreateReviewInput = Readonly<{
  projectId: string;
  artifactId: string;
  reviewer: string;
  category: ReviewCategory;
  summary?: string;
  tags?: readonly string[];
  timestamp?: string;
}>;

export type AddFindingInput = Readonly<{
  reviewId: string;
  description: string;
  severity: FindingSeverity;
  category: ReviewCategory;
  confidence?: number;
  evidence?: string;
  location?: string;
  timestamp?: string;
}>;

export interface ReviewService {
  createReview(input: CreateReviewInput): Promise<Review>;
  getReview(reviewId: string): Promise<Review | null>;
  addFinding(input: AddFindingInput): Promise<Review | null>;
  resolveFinding(reviewId: string, findingId: string, resolution: FindingResolution, resolvedBy: string, timestamp?: string): Promise<Review | null>;
  acceptRisk(reviewId: string, findingId: string, acceptedBy: string, reason: string, impact: string, contingency: string, expiresAt?: string, timestamp?: string): Promise<Review | null>;
  updateStatus(reviewId: string, status: ReviewStatus, timestamp?: string): Promise<Review | null>;
  listByProject(projectId: string): Promise<readonly Review[]>;
  listByArtifact(artifactId: string): Promise<readonly Review[]>;
  compare(reviewId: string, baselineReviewId: string): Promise<ReviewComparison | null>;
}

export const createReviewService = (
  repo: ReviewRepository,
): ReviewService => {
  const createReview = async (input: CreateReviewInput): Promise<Review> => {
    const timestamp = input.timestamp ?? new Date().toISOString();
    const existing = await repo.listByProject(input.projectId);
    const index = existing.length + 1;
    const id = deterministicReviewId(input.projectId, input.artifactId, index);
    const review: Review = Object.freeze({
      schemaVersion: REVIEW_SCHEMA_VERSION,
      id,
      projectId: input.projectId,
      artifactId: input.artifactId,
      reviewer: input.reviewer.trim(),
      category: input.category,
      findings: Object.freeze([]),
      status: 'pending',
      summary: input.summary ?? '',
      duplicateFindings: Object.freeze([]),
      acceptedRisks: Object.freeze([]),
      regressions: Object.freeze([]),
      tags: input.tags ? Object.freeze([...input.tags]) : Object.freeze([]),
      version: 1,
      createdAt: timestamp,
      updatedAt: timestamp,
      metadata: Object.freeze({}),
    });
    await repo.save(review);
    return review;
  };

  const getReview = async (reviewId: string): Promise<Review | null> => {
    return repo.load(reviewId);
  };

  const addFinding = async (input: AddFindingInput): Promise<Review | null> => {
    const review = await repo.load(input.reviewId);
    if (!review) return null;
    const timestamp = input.timestamp ?? new Date().toISOString();
    const findingIndex = review.findings.length + 1;
    const finding: ReviewFinding = Object.freeze({
      id: deterministicFindingId(input.reviewId, findingIndex),
      reviewId: input.reviewId,
      description: input.description.trim(),
      severity: input.severity,
      category: input.category,
      confidence: input.confidence ?? 0.8,
      evidence: input.evidence ?? '',
      location: input.location ?? '',
      resolution: 'unresolved',
      createdAt: timestamp,
    });
    const updated: Review = Object.freeze({
      ...review,
      findings: Object.freeze([...review.findings, finding]),
      updatedAt: timestamp,
    });
    await repo.save(updated);
    return updated;
  };

  const resolveFinding = async (
    reviewId: string,
    findingId: string,
    resolution: FindingResolution,
    resolvedBy: string,
    timestamp?: string,
  ): Promise<Review | null> => {
    const review = await repo.load(reviewId);
    if (!review) return null;
    const t = timestamp ?? new Date().toISOString();
    const findings = review.findings.map(f =>
      f.id === findingId
        ? Object.freeze({ ...f, resolution, resolvedAt: t, resolvedBy })
        : f,
    );
    const updated: Review = Object.freeze({ ...review, findings: Object.freeze(findings), updatedAt: t });
    await repo.save(updated);
    return updated;
  };

  const acceptRisk = async (
    reviewId: string,
    findingId: string,
    acceptedBy: string,
    reason: string,
    impact: string,
    contingency: string,
    expiresAt?: string,
    timestamp?: string,
  ): Promise<Review | null> => {
    const review = await repo.load(reviewId);
    if (!review) return null;
    const t = timestamp ?? new Date().toISOString();
    const risk: AcceptedRisk = Object.freeze({
      findingId,
      acceptedBy,
      reason,
      impact,
      contingency,
      acceptedAt: t,
      expiresAt,
    });
    const findings = review.findings.map(f =>
      f.id === findingId ? Object.freeze({ ...f, resolution: 'accepted' as FindingResolution }) : f,
    );
    const updated: Review = Object.freeze({
      ...review,
      findings: Object.freeze(findings),
      acceptedRisks: Object.freeze([...review.acceptedRisks, risk]),
      updatedAt: t,
    });
    await repo.save(updated);
    return updated;
  };

  const updateStatus = async (reviewId: string, status: ReviewStatus, timestamp?: string): Promise<Review | null> => {
    const review = await repo.load(reviewId);
    if (!review) return null;
    const t = timestamp ?? new Date().toISOString();
    const updated: Review = Object.freeze({
      ...review,
      status,
      updatedAt: t,
      completedAt: status === 'completed' ? t : review.completedAt,
    });
    await repo.save(updated);
    return updated;
  };

  const listByProject = async (projectId: string): Promise<readonly Review[]> => {
    return repo.listByProject(projectId);
  };

  const listByArtifact = async (artifactId: string): Promise<readonly Review[]> => {
    return repo.listByArtifact(artifactId);
  };

  const compare = async (reviewId: string, baselineReviewId: string): Promise<ReviewComparison | null> => {
    const [review, baseline] = await Promise.all([repo.load(reviewId), repo.load(baselineReviewId)]);
    if (!review || !baseline) return null;
    const baselineIds = new Set(baseline.findings.map(f => f.id));
    const reviewIds = new Set(review.findings.map(f => f.id));
    const newFindings = review.findings.filter(f => !baselineIds.has(f.id)).map(f => f.id);
    const resolvedFindings = baseline.findings.filter(f => !reviewIds.has(f.id)).map(f => f.id);
    const unchangedFindings = review.findings.filter(f => baselineIds.has(f.id)).map(f => f.id);
    return Object.freeze({
      reviewId,
      baselineReviewId,
      newFindings: Object.freeze(newFindings),
      resolvedFindings: Object.freeze(resolvedFindings),
      regressedFindings: Object.freeze([]),
      unchangedFindings: Object.freeze(unchangedFindings),
    });
  };

  return Object.freeze({
    createReview,
    getReview,
    addFinding,
    resolveFinding,
    acceptRisk,
    updateStatus,
    listByProject,
    listByArtifact,
    compare,
  }) satisfies ReviewService;
};
