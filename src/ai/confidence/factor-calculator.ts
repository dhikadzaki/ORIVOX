import { deepFreeze } from '../../core/deep-freeze.js';
import type { AiEnrichmentSuggestion } from '../enrichment/enrichment.types.js';
import type { GroundingClaimResult, PostflightSafetyResult } from '../safety/index.js';
import { clampConfidenceScore } from './confidence-labeler.js';
import type {
  AiConfidenceEvidenceReference,
  AiConfidenceFactor,
  AiConfidenceFactorName,
  AiConfidencePolicy,
  AiConfidenceWarning,
} from './confidence.types.js';

export interface ConfidenceFactorInput {
  readonly suggestion: AiEnrichmentSuggestion;
  readonly allSuggestions: readonly AiEnrichmentSuggestion[];
  readonly parserResult?: { readonly success: boolean; readonly report: { readonly recoveredIssues: readonly string[]; readonly warnings: readonly string[]; readonly errors: readonly unknown[]; readonly normalization: readonly string[] } };
  readonly safety?: PostflightSafetyResult;
  readonly policy: AiConfidencePolicy;
}

export interface RawConfidenceFactor {
  readonly name: AiConfidenceFactorName;
  readonly score: number;
  readonly reason: string;
  readonly evidence?: readonly AiConfidenceEvidenceReference[];
  readonly warnings?: readonly AiConfidenceWarning[];
}

export const groundingClaimForSuggestion = (
  suggestion: AiEnrichmentSuggestion,
  safety?: PostflightSafetyResult
): GroundingClaimResult | undefined => {
  const path = suggestion.provenance.parserPath;
  return safety?.grounding.claims.find((claim) => claim.path === path || claim.claim === suggestion.value);
};

export const toEvidenceReferences = (
  claim: GroundingClaimResult | undefined,
  fallback: readonly string[] = []
): readonly AiConfidenceEvidenceReference[] => {
  const evidence = claim?.evidence.map((item) => ({
    sourceCategory: item.sourceCategory,
    sourceId: item.sourceId,
    excerpt: item.excerpt,
    matchingRule: item.matchingRule,
    relationship: item.relationship,
  })) ?? [];
  const fallbackEvidence: AiConfidenceEvidenceReference[] = fallback.map((excerpt) => ({ excerpt }));
  const seen = new Set<string>();
  const unique: AiConfidenceEvidenceReference[] = [];
  for (const item of [...evidence, ...fallbackEvidence]) {
    const key = [item.sourceCategory ?? '', item.sourceId ?? '', item.excerpt.trim().toLocaleLowerCase('en-US')].join('|');
    if (item.excerpt.trim().length === 0 || seen.has(key)) continue;
    seen.add(key);
    unique.push(item);
  }
  return deepFreeze(unique);
};

export const weightedFactor = (
  factor: RawConfidenceFactor,
  policy: AiConfidencePolicy
): AiConfidenceFactor => {
  const score = clampConfidenceScore(factor.score);
  const weight = policy.factorWeights[factor.name];
  return deepFreeze({
    name: factor.name,
    score,
    weight,
    weightedScore: Math.round(score * weight * 10_000) / 10_000,
    reason: factor.reason,
    evidence: factor.evidence ?? [],
    warnings: factor.warnings ?? [],
  });
};

export const warning = (
  code: string,
  message: string,
  suggestion: AiEnrichmentSuggestion,
  factor: AiConfidenceFactorName
): AiConfidenceWarning => deepFreeze({ code, message, suggestionId: suggestion.id, factor });
