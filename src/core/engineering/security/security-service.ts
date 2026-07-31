import { ENGINEERING_SCHEMA_VERSION, createEngineeringMetadata } from '../models.js';
import { type SecurityReviewResult, type SecurityFinding, createSecurityReviewId } from './security-models.js';
import type { EngineeringResult } from '../errors.js';
import { createEngineeringResult } from '../errors.js';

export type SecurityService = Readonly<{
  createReview(findings: readonly SecurityFinding[], reviewer: string): EngineeringResult<SecurityReviewResult>;
  checkReleaseGate(findings: readonly SecurityFinding[]): EngineeringResult<{ passed: boolean; blockingFindings: readonly string[] }>;
  suppressFalsePositive(findings: readonly SecurityFinding[], suppressionIds: readonly string[]): EngineeringResult<readonly SecurityFinding[]>;
}>;

export const createSecurityService = (): SecurityService => {
  const createReview = (findings: readonly SecurityFinding[], reviewer: string): EngineeringResult<SecurityReviewResult> => {
    const criticalCount = findings.filter(f => f.severity === 'critical').length;
    const highCount = findings.filter(f => f.severity === 'high').length;

    const review: SecurityReviewResult = Object.freeze({
      schemaVersion: ENGINEERING_SCHEMA_VERSION,
      reviewId: createSecurityReviewId(),
      findings: Object.freeze(findings.map(f => Object.freeze({ ...f }))),
      passed: criticalCount === 0 && highCount === 0,
      reviewer,
      createdAt: new Date().toISOString(),
      metadata: createEngineeringMetadata(),
    });

    return createEngineeringResult(review);
  };

  const checkReleaseGate = (findings: readonly SecurityFinding[]): EngineeringResult<{ passed: boolean; blockingFindings: readonly string[] }> => {
    const blocking = findings.filter(f => f.severity === 'critical' || f.severity === 'high');
    return createEngineeringResult(Object.freeze({
      passed: blocking.length === 0,
      blockingFindings: Object.freeze(blocking.map(f => `${f.control}: ${f.description}`)),
    }));
  };

  const suppressFalsePositive = (findings: readonly SecurityFinding[], suppressionIds: readonly string[]): EngineeringResult<readonly SecurityFinding[]> => {
    const suppressed = findings.filter(f => !suppressionIds.includes(f.findingId));
    return createEngineeringResult(Object.freeze(suppressed.map(f => Object.freeze({ ...f }))));
  };

  return Object.freeze({ createReview, checkReleaseGate, suppressFalsePositive });
};
