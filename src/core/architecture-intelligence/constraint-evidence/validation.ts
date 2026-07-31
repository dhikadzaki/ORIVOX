import type { Assumption, Evidence } from './types.js';

export interface UnsupportedClaim {
  claim: string;
  reason: string;
  confidence: number;
}

export const findUnsupportedClaims = (
  assumptions: readonly Assumption[],
  evidence: readonly Evidence[],
): readonly UnsupportedClaim[] => {
  const results: UnsupportedClaim[] = [];
  const evidenceMap = new Map(evidence.map(e => [e.evidenceId, e]));

  for (const assumption of assumptions) {
    const hasEvidence = assumption.evidenceIds.some(eid => {
      const ev = evidenceMap.get(eid);
      return ev && ev.verificationStatus === 'verified';
    });

    if (!hasEvidence && assumption.verificationStatus !== 'verified') {
      results.push({
        claim: assumption.description,
        reason: `Assumption "${assumption.assumptionId}" has no supporting verified evidence`,
        confidence: 0.8,
      });
    }
  }

  return Object.freeze(results);
};

export interface StaleAssumption {
  assumption: Assumption;
  reason: string;
}

export const findStaleAssumptions = (
  assumptions: readonly Assumption[],
  now: string,
): readonly StaleAssumption[] => {
  const results: StaleAssumption[] = [];
  const nowDate = new Date(now);

  for (const assumption of assumptions) {
    if (assumption.expirationType === 'temporary' && assumption.expiresAt) {
      const expiresAt = new Date(assumption.expiresAt);
      if (expiresAt < nowDate) {
        results.push({
          assumption,
          reason: `Assumption expired at ${assumption.expiresAt}`,
        });
      }
    }

    if (assumption.verificationStatus !== 'verified' && assumption.verificationStatus !== 'disputed') {
      const createdAt = new Date(assumption.createdAt);
      const daysOld = (nowDate.getTime() - createdAt.getTime()) / (1000 * 60 * 60 * 24);
      if (daysOld > 90 && assumption.expirationType === 'permanent') {
        results.push({
          assumption,
          reason: `Assumption is ${Math.round(daysOld)} days old and still unverified`,
        });
      }
    }
  }

  return Object.freeze(results);
};

export interface EvidenceConflict {
  evidenceA: Evidence;
  evidenceB: Evidence;
  conflictDescription: string;
}

export const findConflictingEvidence = (
  allEvidence: readonly Evidence[],
): readonly EvidenceConflict[] => {
  const results: EvidenceConflict[] = [];

  for (let i = 0; i < allEvidence.length; i++) {
    for (let j = i + 1; j < allEvidence.length; j++) {
      const a = allEvidence[i];
      const b = allEvidence[j];
      if (a.strength === 'strong' && b.strength === 'strong' && a.sourceType !== b.sourceType) {
        if (a.description.toLowerCase().includes('must') && b.description.toLowerCase().includes('must not')) {
          results.push({
            evidenceA: a,
            evidenceB: b,
            conflictDescription: `Evidence "${a.evidenceId}" and "${b.evidenceId}" from different sources have conflicting directives`,
          });
        }
      }
    }
  }

  return Object.freeze(results);
};
