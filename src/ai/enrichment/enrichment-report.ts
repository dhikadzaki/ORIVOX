import { deepFreeze } from '../../core/deep-freeze.js';
import type { AiEnrichmentCategory } from '../config/index.js';
import { SUPPORTED_ENRICHMENT_CATEGORIES } from './enrichment-policy.js';
import type { AiEnrichmentSuggestion, EnrichmentMode, EnrichmentReport } from './enrichment.types.js';
import type { PostflightSafetyResult } from '../safety/index.js';

const emptyCounts = (): Record<AiEnrichmentCategory, number> => ({
  'executive-summary': 0,
  'requirement-summary': 0,
  'risk-suggestion': 0,
  'missing-requirement': 0,
  'architecture-suggestion': 0,
  'technology-suggestion': 0,
  'improvement-recommendation': 0,
  'clarification-recommendation': 0,
});

export const createEnrichmentReport = (details: {
  readonly mode: EnrichmentMode;
  readonly enabled: boolean;
  readonly includedCategories: readonly AiEnrichmentCategory[];
  readonly totalCandidates: number;
  readonly active: readonly AiEnrichmentSuggestion[];
  readonly rejected: readonly AiEnrichmentSuggestion[];
  readonly parserSuccess: boolean;
  readonly safety?: PostflightSafetyResult;
  readonly warnings: readonly string[];
}): EnrichmentReport => {
  const counts = emptyCounts();
  for (const suggestion of details.active) counts[suggestion.category] += 1;
  const included = new Set(details.includedCategories);

  return deepFreeze({
    mode: details.mode,
    enabled: details.enabled,
    includedCategories: [...details.includedCategories],
    skippedCategories: SUPPORTED_ENRICHMENT_CATEGORIES.filter((category) => !included.has(category)),
    totalCandidates: details.totalCandidates,
    activeSuggestions: details.active.length,
    rejectedSuggestions: details.rejected.length,
    byCategory: counts,
    parserSuccess: details.parserSuccess,
    ...(details.safety === undefined ? {} : {
      safetyDisposition: details.safety.disposition,
      safetyPassed: details.safety.passed,
      groundingSummary: details.safety.grounding.summary,
    }),
    warnings: [...details.warnings],
    rejected: details.rejected,
  });
};
