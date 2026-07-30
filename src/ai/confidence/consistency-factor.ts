import type { AiEnrichmentSuggestion } from '../enrichment/enrichment.types.js';
import type { RawConfidenceFactor, ConfidenceFactorInput } from './factor-calculator.js';
import { groundingClaimForSuggestion, warning } from './factor-calculator.js';

const normalize = (value: string): string =>
  value.normalize('NFKC').toLocaleLowerCase('en-US').replace(/[^a-z0-9\s-]/gu, ' ').replace(/\s+/gu, ' ').trim();

const tokens = (value: string): readonly string[] =>
  normalize(value).split(' ').filter((token) => token.length >= 3 && !['the', 'and', 'for', 'with', 'this', 'that'].includes(token));

const overlap = (left: string, right: string): number => {
  const leftTokens = new Set(tokens(left));
  const rightTokens = new Set(tokens(right));
  if (leftTokens.size === 0 || rightTokens.size === 0) return 0;
  let shared = 0;
  for (const token of leftTokens) if (rightTokens.has(token)) shared += 1;
  return shared / Math.min(leftTokens.size, rightTokens.size);
};

const repeatedValues = (suggestion: AiEnrichmentSuggestion, all: readonly AiEnrichmentSuggestion[]): number =>
  all.filter((item) => item.id !== suggestion.id && normalize(item.value) === normalize(suggestion.value)).length;

export const calculateConsistencyFactor = (input: ConfidenceFactorInput): RawConfidenceFactor => {
  const claim = groundingClaimForSuggestion(input.suggestion, input.safety);
  const conflictingThreat = input.safety?.threats.some((threat) =>
    threat.type === 'conflicting-claim' && (threat.location === input.suggestion.provenance.parserPath || threat.evidence === input.suggestion.value)
  ) ?? false;
  if (input.suggestion.groundingStatus === 'conflicting' || claim?.status === 'conflicting' || conflictingThreat) {
    return {
      name: 'consistency',
      score: 0,
      reason: 'Suggestion is inconsistent with deterministic requirements or safety conflict findings.',
      warnings: [warning('INCONSISTENT_WITH_DETERMINISTIC_FACTS', 'Conflicting suggestions receive zero confidence.', input.suggestion, 'consistency')],
    };
  }
  if (repeatedValues(input.suggestion, input.allSuggestions) > 0) {
    return { name: 'consistency', score: 0.65, reason: 'Suggestion is internally duplicated but not conflicting.' };
  }
  const evidenceText = (input.suggestion.evidence ?? []).join(' ');
  if (evidenceText.length > 0 && overlap(input.suggestion.value, evidenceText) >= 0.35) {
    return { name: 'consistency', score: 0.9, reason: 'Suggestion text aligns with attached deterministic evidence.' };
  }
  if (input.suggestion.groundingStatus === 'grounded' || input.suggestion.groundingStatus === 'partially-grounded') {
    return { name: 'consistency', score: 0.8, reason: 'Grounding status indicates no deterministic contradiction.' };
  }
  return { name: 'consistency', score: 0.55, reason: 'Suggestion has no detected contradiction but is not directly aligned with deterministic facts.' };
};
