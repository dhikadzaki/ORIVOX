import type { RawConfidenceFactor, ConfidenceFactorInput } from './factor-calculator.js';
import { groundingClaimForSuggestion, toEvidenceReferences, warning } from './factor-calculator.js';

export const calculateGroundingFactor = (input: ConfidenceFactorInput): RawConfidenceFactor => {
  const claim = groundingClaimForSuggestion(input.suggestion, input.safety);
  const status = claim?.status ?? input.suggestion.groundingStatus;
  const score = input.policy.groundingScores[status];
  const evidence = toEvidenceReferences(claim, input.suggestion.evidence ?? []);

  const reasons = {
    grounded: `Suggestion is grounded by ${evidence.length} deterministic evidence reference(s).`,
    'partially-grounded': `Suggestion is partially grounded by ${evidence.length} deterministic evidence reference(s).`,
    unverified: 'Suggestion is not supported by deterministic facts and remains visibly uncertain.',
    'not-applicable': 'Suggestion is not a factual claim that can be grounded directly.',
    conflicting: 'Suggestion conflicts with deterministic requirements facts.',
  } as const;

  return {
    name: 'grounding',
    score,
    reason: reasons[status],
    evidence,
    warnings: status === 'unverified'
      ? [warning('UNVERIFIED_GROUNDING', 'Unverified suggestions cannot receive a high confidence label.', input.suggestion, 'grounding')]
      : [],
  };
};
