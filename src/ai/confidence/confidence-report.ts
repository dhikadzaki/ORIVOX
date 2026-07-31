import { deepFreeze } from '../../core/deep-freeze.js';
import type { AiEnrichmentCategory } from '../config/index.js';
import type { GroundingStatus } from '../safety/index.js';
import { AI_CONFIDENCE_FACTOR_NAMES } from './confidence-policy.js';
import { labelConfidenceScore, roundConfidenceScore } from './confidence-labeler.js';
import type {
  AiConfidenceFactorName,
  AiConfidenceLabel,
  AiConfidenceReport,
  AiConfidenceWarning,
  AiSuggestionConfidence,
} from './confidence.types.js';

const emptyLabels = (): Record<AiConfidenceLabel, number> => ({ high: 0, medium: 0, low: 0, zero: 0 });

const emptyCategories = (): Record<AiEnrichmentCategory, number> => ({
  'executive-summary': 0,
  'requirement-summary': 0,
  'risk-suggestion': 0,
  'missing-requirement': 0,
  'architecture-suggestion': 0,
  'technology-suggestion': 0,
  'improvement-recommendation': 0,
  'clarification-recommendation': 0,
});

const emptyGrounding = (): Record<GroundingStatus, number> => ({
  grounded: 0,
  'partially-grounded': 0,
  unverified: 0,
  conflicting: 0,
  'not-applicable': 0,
});

const median = (values: readonly number[]): number => {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[middle] ?? 0;
  return ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
};

export const createAiConfidenceReport = (details: {
  readonly suggestions: readonly AiSuggestionConfidence[];
  readonly groundingStatuses: Readonly<Record<string, GroundingStatus>>;
  readonly deterministicConfidence: number;
  readonly warnings: readonly AiConfidenceWarning[];
  readonly appliedPolicies: readonly string[];
}): AiConfidenceReport => {
  const scores = details.suggestions.map((suggestion) => suggestion.score);
  const average = scores.length === 0 ? 0 : scores.reduce((total, score) => total + score, 0) / scores.length;
  const countsByLabel = emptyLabels();
  const countsByCategory = emptyCategories();
  const countsByGroundingStatus = emptyGrounding();

  for (const suggestion of details.suggestions) {
    countsByLabel[suggestion.label] += 1;
    countsByCategory[suggestion.category] += 1;
    const grounding = details.groundingStatuses[suggestion.suggestionId];
    if (grounding !== undefined) countsByGroundingStatus[grounding] += 1;
  }

  const factorSummaries = AI_CONFIDENCE_FACTOR_NAMES.map((name: AiConfidenceFactorName) => {
    const factors = details.suggestions.flatMap((suggestion) => suggestion.factors.filter((factor) => factor.name === name));
    const factorAverage = factors.length === 0 ? 0 : factors.reduce((total, factor) => total + factor.score, 0) / factors.length;
    return {
      name,
      averageScore: roundConfidenceScore(factorAverage),
      weight: factors[0]?.weight ?? 0,
    };
  });

  const overallScore = roundConfidenceScore(average);
  return deepFreeze({
    overallScore,
    overallLabel: labelConfidenceScore(overallScore),
    bySuggestion: details.suggestions,
    summary: {
      totalSuggestions: details.suggestions.length,
      scoredSuggestions: details.suggestions.length,
      zeroConfidenceSuggestions: details.suggestions.filter((suggestion) => suggestion.score === 0).length,
      averageScore: overallScore,
      medianScore: roundConfidenceScore(median(scores)),
      countsByLabel,
      countsByCategory,
      countsByGroundingStatus,
    },
    factorSummaries,
    warnings: details.warnings,
    appliedPolicies: [...details.appliedPolicies],
    deterministicConfidence: roundConfidenceScore(details.deterministicConfidence),
    separationStatement: 'AI confidence is a deterministic policy score reported separately from deterministic requirements confidence.',
  });
};

export const confidenceBySuggestionId = (
  report: AiConfidenceReport
): Readonly<Record<string, AiSuggestionConfidence>> => {
  const byId: Record<string, AiSuggestionConfidence> = {};
  for (const confidence of report.bySuggestion) byId[confidence.suggestionId] = confidence;
  return deepFreeze(byId);
};
