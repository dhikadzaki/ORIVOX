import type { RawConfidenceFactor, ConfidenceFactorInput } from './factor-calculator.js';
import { warning } from './factor-calculator.js';

const words = (value: string): readonly string[] =>
  value.normalize('NFKC').toLocaleLowerCase('en-US').split(/\s+/u).filter((word) => /[\p{Letter}\p{Number}]/u.test(word));

export const calculateSpecificityFactor = (input: ConfidenceFactorInput): RawConfidenceFactor => {
  const text = [input.suggestion.value, input.suggestion.detail ?? ''].join(' ').trim();
  if (input.suggestion.value.trim().length === 0) {
    return {
      name: 'specificity',
      score: 0,
      reason: 'Suggestion value is empty.',
      warnings: [warning('EMPTY_SUGGESTION', 'Empty suggestions receive zero confidence.', input.suggestion, 'specificity')],
    };
  }
  if (input.policy.specificity.vaguePatterns.some((pattern) => pattern.test(input.suggestion.value.trim()))) {
    return {
      name: 'specificity',
      score: 0.2,
      reason: 'Suggestion matches explicit vague or placeholder language.',
      warnings: [warning('VAGUE_SUGGESTION', 'Vague suggestions receive lower confidence.', input.suggestion, 'specificity')],
    };
  }
  const wordCount = words(text).length;
  const concreteHits = input.policy.specificity.concreteWords.filter((word) => text.toLocaleLowerCase('en-US').includes(word)).length;
  const hasDetail = (input.suggestion.detail ?? '').trim().length > 0;
  const hasActionCue = /\b(add|use|separate|define|track|validate|audit|expose|clarify|document|mitigate)\b/iu.test(text);

  if (wordCount < input.policy.specificity.minimumMeaningfulWords) {
    return { name: 'specificity', score: 0.35, reason: `Suggestion has only ${wordCount} meaningful word(s).` };
  }
  if (hasDetail && hasActionCue && concreteHits > 0) {
    return { name: 'specificity', score: 0.9, reason: 'Suggestion includes detail, an action cue, and concrete domain terms.' };
  }
  if (hasDetail || hasActionCue || concreteHits > 0) {
    return { name: 'specificity', score: 0.65, reason: 'Suggestion has some actionable or concrete wording but limited detail.' };
  }
  return { name: 'specificity', score: 0.45, reason: 'Suggestion is understandable but lacks explicit action or concrete domain terms.' };
};
