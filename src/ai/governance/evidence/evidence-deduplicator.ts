import type { GovernanceEvidence } from '../models/index.js';

const evidenceKey = (evidence: GovernanceEvidence): string => [
  evidence.source,
  evidence.ref,
  evidence.label,
  evidence.value === undefined ? 'none' : String(evidence.value),
  evidence.unit ?? 'none',
].join('\u001f');

export const deduplicateGovernanceEvidence = (evidence: readonly GovernanceEvidence[]): readonly GovernanceEvidence[] => {
  const seen = new Set<string>();
  const deduplicated: GovernanceEvidence[] = [];
  for (const item of evidence) {
    const key = evidenceKey(item);
    if (seen.has(key)) continue;
    seen.add(key);
    deduplicated.push(item);
  }
  return Object.freeze(deduplicated);
};
