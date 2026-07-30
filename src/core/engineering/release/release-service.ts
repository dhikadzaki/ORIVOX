import { ENGINEERING_SCHEMA_VERSION, createEngineeringMetadata } from '../models.js';
import { type ReleaseCandidate, type ReleaseGateDecision, createReleaseId } from './release-models.js';
import type { EngineeringResult } from '../errors.js';
import { createEngineeringResult } from '../errors.js';

export type ReleaseService = Readonly<{
  createCandidate(version: string, sourceSnapshot: string, buildChecksum: string, changeSummary: string): EngineeringResult<ReleaseCandidate>;
  evaluateGate(candidate: ReleaseCandidate): EngineeringResult<ReleaseGateDecision>;
  approveCandidate(candidate: ReleaseCandidate): EngineeringResult<ReleaseCandidate>;
}>;

export const createReleaseService = (): ReleaseService => {
  const createCandidate = (version: string, sourceSnapshot: string, buildChecksum: string, changeSummary: string): EngineeringResult<ReleaseCandidate> => {
    const candidate: ReleaseCandidate = Object.freeze({
      schemaVersion: ENGINEERING_SCHEMA_VERSION,
      releaseId: createReleaseId(),
      version,
      sourceSnapshot,
      buildChecksum,
      artifactProvenance: `build-${buildChecksum}`,
      changeSummary,
      dependencies: Object.freeze([]),
      knownLimitations: Object.freeze([]),
      securityStatement: 'pending',
      testEvidenceBundle: 'pending',
      evaluationEvidenceBundle: 'pending',
      approved: false,
      createdAt: new Date().toISOString(),
      metadata: createEngineeringMetadata(),
    });
    return createEngineeringResult(candidate);
  };

  const evaluateGate = (candidate: ReleaseCandidate): EngineeringResult<ReleaseGateDecision> => {
    if (!candidate.sourceSnapshot) return createEngineeringResult('failed' as ReleaseGateDecision);
    if (!candidate.buildChecksum) return createEngineeringResult('failed' as ReleaseGateDecision);
    return createEngineeringResult('passed' as ReleaseGateDecision);
  };

  const approveCandidate = (candidate: ReleaseCandidate): EngineeringResult<ReleaseCandidate> => {
    return createEngineeringResult(Object.freeze({ ...candidate, approved: true }));
  };

  return Object.freeze({ createCandidate, evaluateGate, approveCandidate });
};
