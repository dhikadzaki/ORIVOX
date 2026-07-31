import { deepFreeze } from '../../core/deep-freeze.js';
import type { AiEnrichmentSuggestion } from '../enrichment/enrichment.types.js';
import type { SafetyThreat } from '../safety/index.js';
import { calculateCompletenessFactor } from './completeness-factor.js';
import { ConfidenceError } from './confidence-errors.js';
import { labelConfidenceScore, roundConfidenceScore } from './confidence-labeler.js';
import { resolveAiConfidencePolicy } from './confidence-policy.js';
import { createAiConfidenceReport } from './confidence-report.js';
import type {
  AiConfidenceCap,
  AiConfidenceEngine,
  AiConfidenceFactor,
  AiConfidenceInput,
  AiConfidenceOverride,
  AiConfidenceReport,
  AiConfidenceWarning,
  AiSuggestionConfidence,
  AiSuggestionConfidenceInput,
} from './confidence.types.js';
import { calculateConsistencyFactor } from './consistency-factor.js';
import { calculateEvidenceFactor } from './evidence-factor.js';
import { weightedFactor, type ConfidenceFactorInput } from './factor-calculator.js';
import { calculateGroundingFactor } from './grounding-factor.js';
import { calculateParserQualityFactor } from './parser-quality-factor.js';
import { calculateProvenanceFactor } from './provenance-factor.js';
import { calculateSafetyFactor } from './safety-factor.js';
import { calculateSpecificityFactor } from './specificity-factor.js';

const activeSuggestions = (suggestions: readonly AiEnrichmentSuggestion[]): readonly AiEnrichmentSuggestion[] =>
  suggestions.filter((suggestion) => suggestion.status === 'suggested');

const isValidSuggestion = (suggestion: AiEnrichmentSuggestion): boolean =>
  suggestion.id.trim().length > 0 && suggestion.value.trim().length > 0 && suggestion.category.trim().length > 0;

const criticalThreat = (threats: readonly SafetyThreat[] = []): SafetyThreat | undefined =>
  threats.find((threat) => threat.severity === 'critical');

const highConflictThreat = (threats: readonly SafetyThreat[] = []): SafetyThreat | undefined =>
  threats.find((threat) => threat.severity === 'high' && threat.type === 'conflicting-claim');

const calculateFactors = (input: ConfidenceFactorInput): readonly AiConfidenceFactor[] =>
  deepFreeze([
    weightedFactor(calculateGroundingFactor(input), input.policy),
    weightedFactor(calculateEvidenceFactor(input), input.policy),
    weightedFactor(calculateConsistencyFactor(input), input.policy),
    weightedFactor(calculateSpecificityFactor(input), input.policy),
    weightedFactor(calculateParserQualityFactor(input), input.policy),
    weightedFactor(calculateSafetyFactor(input), input.policy),
    weightedFactor(calculateProvenanceFactor(input), input.policy),
    weightedFactor(calculateCompletenessFactor(input), input.policy),
  ]);

const hardOverrides = (input: ConfidenceFactorInput): readonly AiConfidenceOverride[] => {
  const overrides: AiConfidenceOverride[] = [];
  if (!isValidSuggestion(input.suggestion)) {
    overrides.push({ code: 'INVALID_SUGGESTION', reason: 'Suggestion has an empty required field.', score: 0, suggestionId: input.suggestion.id });
  }
  if (input.suggestion.groundingStatus === 'conflicting') {
    overrides.push({ code: 'CONFLICTING_GROUNDING', reason: 'Suggestion grounding conflicts with deterministic requirements.', score: 0, suggestionId: input.suggestion.id });
  }
  if (input.safety?.disposition === 'reject') {
    overrides.push({ code: 'SAFETY_REJECTED', reason: 'Postflight safety rejected the AI output.', score: 0, suggestionId: input.suggestion.id });
  }
  const critical = criticalThreat(input.safety?.threats);
  if (critical !== undefined) {
    overrides.push({ code: 'CRITICAL_SAFETY_THREAT', reason: `Critical safety threat '${critical.ruleId}' is present.`, score: 0, suggestionId: input.suggestion.id });
  }
  const highConflict = highConflictThreat(input.safety?.threats);
  if (highConflict !== undefined) {
    overrides.push({ code: 'CONFLICTING_GROUNDING', reason: `High-severity conflict threat '${highConflict.ruleId}' is present.`, score: 0, suggestionId: input.suggestion.id });
  }
  if (input.parserResult === undefined || !input.parserResult.success || input.parserResult.report.errors.length > 0) {
    overrides.push({ code: 'PARSER_FAILURE', reason: 'Parser failed or returned validation errors.', score: 0, suggestionId: input.suggestion.id });
  }
  return deepFreeze(overrides);
};

const provenanceIncomplete = (suggestion: AiEnrichmentSuggestion): boolean =>
  suggestion.provenance.provider.trim().length === 0 ||
  suggestion.provenance.provider.trim().toLocaleLowerCase('en-US') === 'unknown' ||
  suggestion.provenance.model === undefined ||
  suggestion.provenance.timestamp.trim().length === 0 ||
  suggestion.provenance.templateId === undefined ||
  suggestion.provenance.templateVersion === undefined;

const scoreCaps = (input: ConfidenceFactorInput): readonly AiConfidenceCap[] => {
  const caps: AiConfidenceCap[] = [];
  if (input.suggestion.groundingStatus === 'unverified') {
    caps.push({ code: 'UNVERIFIED_GROUNDING_CAP', reason: 'Unverified suggestions cannot reach HIGH confidence.', maxScore: input.policy.caps.unverifiedGrounding, suggestionId: input.suggestion.id });
  }
  if (input.suggestion.groundingStatus === 'partially-grounded') {
    caps.push({ code: 'PARTIALLY_GROUNDED_CAP', reason: 'Partially grounded suggestions cannot reach HIGH confidence.', maxScore: input.policy.caps.partiallyGrounded, suggestionId: input.suggestion.id });
  }
  if (input.safety?.disposition === 'require-review') {
    caps.push({ code: 'REQUIRE_REVIEW_SAFETY_CAP', reason: 'Require-review safety disposition cannot reach HIGH confidence.', maxScore: input.policy.caps.requireReviewSafety, suggestionId: input.suggestion.id });
  }
  if (provenanceIncomplete(input.suggestion)) {
    caps.push({ code: 'MISSING_PROVENANCE_CAP', reason: 'Incomplete provenance cannot reach HIGH confidence.', maxScore: input.policy.caps.missingProvenance, suggestionId: input.suggestion.id });
  }
  if ((input.parserResult?.report.recoveredIssues.length ?? 0) > 0) {
    caps.push({ code: 'RECOVERED_PARSER_CAP', reason: 'Recovered parser output cannot reach HIGH confidence.', maxScore: input.policy.caps.recoveredParser, suggestionId: input.suggestion.id });
  }
  return deepFreeze(caps);
};

const explanation = (confidence: {
  readonly score: number;
  readonly label: string;
  readonly factors: readonly AiConfidenceFactor[];
  readonly overrides: readonly AiConfidenceOverride[];
  readonly caps: readonly AiConfidenceCap[];
}): string => {
  if (confidence.overrides.length > 0) return `Zero confidence: ${confidence.overrides[0]?.reason ?? 'a hard override was applied'}`;
  const grounding = confidence.factors.find((factor) => factor.name === 'grounding');
  const parser = confidence.factors.find((factor) => factor.name === 'parser-quality');
  const safety = confidence.factors.find((factor) => factor.name === 'safety');
  if (confidence.label === 'high') {
    return `${grounding?.reason ?? 'Grounding is strong'} Parser quality and safety checks support the suggestion.`;
  }
  if (confidence.label === 'medium') {
    return `${grounding?.reason ?? 'Grounding is limited'} ${parser?.reason ?? 'Parser quality was considered'}`;
  }
  return `${grounding?.reason ?? 'Grounding is weak'} ${safety?.reason ?? 'Safety signals were considered'}`;
};

const scoreSuggestion = (input: ConfidenceFactorInput): AiSuggestionConfidence => {
  const factors = calculateFactors(input);
  const rawScore = factors.reduce((total, factor) => total + factor.weightedScore, 0);
  const overrides = hardOverrides(input);
  const caps = scoreCaps(input);
  const cappedScore = caps.reduce((score, cap) => Math.min(score, cap.maxScore), rawScore);
  const score = roundConfidenceScore(overrides.length > 0 ? 0 : cappedScore);
  const label = labelConfidenceScore(score, input.policy);
  const warnings = deepFreeze(factors.flatMap((factor) => factor.warnings));
  const result: AiSuggestionConfidence = {
    suggestionId: input.suggestion.id,
    category: input.suggestion.category,
    score,
    label,
    factors,
    explanation: explanation({ score, label, factors, overrides, caps }),
    warnings,
    appliedOverrides: overrides,
    appliedCaps: caps,
  };
  return deepFreeze(result) as AiSuggestionConfidence;
};

export const scoreAiSuggestions = (input: AiSuggestionConfidenceInput): AiConfidenceReport => {
  const policy = resolveAiConfidencePolicy(input.options?.policy);
  if (!Number.isFinite(input.deterministicConfidence) || input.deterministicConfidence < 0 || input.deterministicConfidence > 1) {
    throw new ConfidenceError({
      code: 'INVALID_CONFIDENCE_INPUT',
      message: 'deterministicConfidence must be reported as a separate score between 0 and 1.',
      metadata: { deterministicConfidence: String(input.deterministicConfidence) },
    });
  }

  const suggestions = activeSuggestions(input.suggestions);
  if (policy.strictMode && suggestions.length > 0) {
    if (input.parserResult === undefined) throw new ConfidenceError({ code: 'MISSING_PARSER_METADATA', message: 'Parser result is required for AI confidence scoring.' });
    if (input.safety === undefined) throw new ConfidenceError({ code: 'MISSING_SAFETY_RESULT', message: 'Postflight safety result is required for AI confidence scoring.' });
  }

  const warnings: AiConfidenceWarning[] = [];
  if (input.safety === undefined) warnings.push({ code: 'MISSING_SAFETY_RESULT', message: 'Safety result was not available for aggregate confidence scoring.' });
  if (input.parserResult === undefined) warnings.push({ code: 'MISSING_PARSER_METADATA', message: 'Parser result was not available for aggregate confidence scoring.' });

  const scored = suggestions.map((suggestion) => scoreSuggestion({
    suggestion,
    allSuggestions: suggestions,
    parserResult: input.parserResult,
    safety: input.safety,
    policy,
  }));
  const groundingStatuses = Object.fromEntries(suggestions.map((suggestion) => [suggestion.id, suggestion.groundingStatus]));
  return createAiConfidenceReport({
    suggestions: scored,
    groundingStatuses,
    deterministicConfidence: input.deterministicConfidence,
    warnings,
    appliedPolicies: [
      'weighted-factor-sum',
      'hard-overrides-before-caps',
      'most-restrictive-cap-wins',
      'mean-active-suggestion-overall-score',
      'deterministic-confidence-reported-reference-only',
    ],
  });
};

export const scoreAiConfidence = (input: AiConfidenceInput): AiConfidenceReport => {
  if (input.enrichedResult === undefined) {
    throw new ConfidenceError({ code: 'INVALID_CONFIDENCE_INPUT', message: 'enrichedResult is required for AI confidence scoring.' });
  }
  return scoreAiSuggestions({
    suggestions: input.enrichedResult.aiSuggestions,
    deterministicConfidence: input.enrichedResult.deterministic.analysis.confidence,
    parserResult: input.parserResult,
    safety: input.safety,
    options: input.options,
  });
};

export const applyAiConfidenceToSuggestions = (input: AiSuggestionConfidenceInput): readonly AiEnrichmentSuggestion[] => {
  const report = scoreAiSuggestions(input);
  const byId = new Map(report.bySuggestion.map((confidence) => [confidence.suggestionId, confidence]));
  return deepFreeze(input.suggestions.map((suggestion) => {
    const confidence = byId.get(suggestion.id);
    if (confidence === undefined) return suggestion;
    return deepFreeze({ ...suggestion, confidence: confidence.score });
  }));
};

export const createAiConfidenceEngine = (): AiConfidenceEngine => ({
  score: (input) => scoreAiConfidence(input),
});
