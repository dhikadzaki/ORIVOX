import type { AiEnrichmentCategory } from '../config/index.js';
import type { RawConfidenceFactor, ConfidenceFactorInput } from './factor-calculator.js';
import { warning } from './factor-calculator.js';

const DETAIL_REQUIRED = new Set<AiEnrichmentCategory>([
  'missing-requirement',
  'architecture-suggestion',
  'technology-suggestion',
  'improvement-recommendation',
  'clarification-recommendation',
]);

export const calculateCompletenessFactor = (input: ConfidenceFactorInput): RawConfidenceFactor => {
  const suggestion = input.suggestion;
  const required = [
    suggestion.id.trim().length > 0,
    suggestion.category.trim().length > 0,
    suggestion.value.trim().length > 0,
    suggestion.status === 'suggested',
    suggestion.groundingStatus.trim().length > 0,
    suggestion.provenance.provider.trim().length > 0,
  ];
  const needsDetail = DETAIL_REQUIRED.has(suggestion.category);
  if (needsDetail) required.push((suggestion.detail ?? '').trim().length > 0);
  const present = required.filter(Boolean).length;
  const score = present / required.length;

  return {
    name: 'completeness',
    score,
    reason: present === required.length
      ? 'Suggestion includes all required category, value, status, grounding, provenance, and detail fields.'
      : `Suggestion includes ${present} of ${required.length} required completeness field(s).`,
    warnings: present === required.length ? [] : [warning('INCOMPLETE_SUGGESTION', 'Incomplete suggestion fields lower confidence.', suggestion, 'completeness')],
  };
};
