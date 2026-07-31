import type { RawConfidenceFactor, ConfidenceFactorInput } from './factor-calculator.js';
import { groundingClaimForSuggestion, toEvidenceReferences, warning } from './factor-calculator.js';

export const calculateEvidenceFactor = (input: ConfidenceFactorInput): RawConfidenceFactor => {
  const claim = groundingClaimForSuggestion(input.suggestion, input.safety);
  const evidence = toEvidenceReferences(claim, input.suggestion.evidence ?? []);
  const conflicting = evidence.some((item) => item.relationship === 'conflicts');
  const sourceKeys = new Set(evidence.map((item) => `${item.sourceCategory ?? 'suggestion'}:${item.sourceId ?? item.excerpt}`));

  if (conflicting) {
    return {
      name: 'evidence',
      score: 0,
      reason: 'Evidence includes a deterministic conflict reference.',
      evidence,
      warnings: [warning('CONFLICTING_EVIDENCE', 'Conflicting evidence forces zero evidence confidence.', input.suggestion, 'evidence')],
    };
  }
  if (evidence.length === 0) {
    return {
      name: 'evidence',
      score: 0.15,
      reason: 'No evidence references are attached to the suggestion.',
      evidence,
      warnings: [warning('MISSING_EVIDENCE', 'Missing evidence lowers AI confidence.', input.suggestion, 'evidence')],
    };
  }
  if (sourceKeys.size >= 2) {
    return {
      name: 'evidence',
      score: 0.9,
      reason: `Evidence includes ${sourceKeys.size} unique source reference(s) without conflicts.`,
      evidence,
    };
  }
  return {
    name: 'evidence',
    score: 0.6,
    reason: 'Evidence has one unique supporting reference.',
    evidence,
  };
};
