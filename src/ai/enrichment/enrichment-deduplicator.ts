import type { AiEnrichmentSuggestion } from './enrichment.types.js';
import { categorySortIndex } from './enrichment-policy.js';
import { normalizeEnrichmentKey } from './enrichment-normalizer.js';

export const suggestionIdentity = (suggestion: Pick<AiEnrichmentSuggestion, 'category' | 'value'>): string =>
  `${suggestion.category}|${normalizeEnrichmentKey(suggestion.value)}`;

export const sortEnrichmentSuggestions = (
  suggestions: readonly AiEnrichmentSuggestion[]
): readonly AiEnrichmentSuggestion[] =>
  Object.freeze(
    [...suggestions].sort((left, right) =>
      categorySortIndex(left.category) - categorySortIndex(right.category) ||
      normalizeEnrichmentKey(left.value).localeCompare(normalizeEnrichmentKey(right.value)) ||
      left.id.localeCompare(right.id)
    )
  );

export const deduplicateEnrichmentSuggestions = (
  suggestions: readonly AiEnrichmentSuggestion[]
): readonly AiEnrichmentSuggestion[] => {
  const byIdentity = new Map<string, AiEnrichmentSuggestion>();
  for (const suggestion of suggestions) {
    const key = suggestionIdentity(suggestion);
    if (!byIdentity.has(key)) byIdentity.set(key, suggestion);
  }
  return sortEnrichmentSuggestions([...byIdentity.values()]);
};
