import { createEngineeringMetadata, ENGINEERING_SCHEMA_VERSION } from '../models.js';
import { type CodeReviewResult, type ReviewFinding, createReviewId } from './review-models.js';
import type { EngineeringResult } from '../errors.js';
import { createEngineeringResult } from '../errors.js';

export type ReviewService = Readonly<{
  createReview(findings: readonly ReviewFinding[], summary: string, reviewer: string): EngineeringResult<CodeReviewResult>;
  calculateQualityScore(findings: readonly ReviewFinding[]): EngineeringResult<number>;
  deduplicateFindings(findings: readonly ReviewFinding[]): EngineeringResult<readonly ReviewFinding[]>;
}>;

export const createReviewService = (): ReviewService => {
  const createReview = (findings: readonly ReviewFinding[], summary: string, reviewer: string): EngineeringResult<CodeReviewResult> => {
    const qualityScore = Math.max(0, 100 - findings.reduce((score, f) => {
      switch (f.severity) {
        case 'critical': return score + 20;
        case 'high': return score + 10;
        case 'medium': return score + 5;
        case 'low': return score + 2;
        default: return score;
      }
    }, 0));

    const review: CodeReviewResult = Object.freeze({
      schemaVersion: ENGINEERING_SCHEMA_VERSION,
      reviewId: createReviewId(),
      findings: Object.freeze(findings.map(f => Object.freeze({ ...f }))),
      summary,
      qualityScore,
      passed: qualityScore >= 70,
      reviewer,
      createdAt: new Date().toISOString(),
      metadata: createEngineeringMetadata(),
    });

    return createEngineeringResult(review);
  };

  const calculateQualityScore = (findings: readonly ReviewFinding[]): EngineeringResult<number> => {
    const score = Math.max(0, 100 - findings.reduce((s, f) => {
      switch (f.severity) { case 'critical': return s + 20; case 'high': return s + 10; case 'medium': return s + 5; case 'low': return s + 2; default: return s; }
    }, 0));
    return createEngineeringResult(score);
  };

  const deduplicateFindings = (findings: readonly ReviewFinding[]): EngineeringResult<readonly ReviewFinding[]> => {
    const seen = new Set<string>();
    const deduped: ReviewFinding[] = [];
    for (const f of findings) {
      const key = `${f.category}:${f.filePath}:${f.description.slice(0, 50)}`;
      if (!seen.has(key)) { seen.add(key); deduped.push(f); }
    }
    return createEngineeringResult(Object.freeze(deduped));
  };

  return Object.freeze({ createReview, calculateQualityScore, deduplicateFindings });
};
