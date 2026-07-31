import type { AiEnrichmentCategory } from '../config/index.js';
import type { AiEnrichedResult, AiEnrichmentSuggestion } from '../enrichment/enrichment.types.js';
import type { ParserResult } from '../parser/index.js';
import type { GroundingEvidence, GroundingStatus, PostflightSafetyResult, SafetyDisposition } from '../safety/index.js';

export type AiConfidenceLevel = number;

export type AiConfidenceLabel = 'high' | 'medium' | 'low' | 'zero';

export type AiConfidenceFactorName =
  | 'grounding'
  | 'evidence'
  | 'consistency'
  | 'specificity'
  | 'parser-quality'
  | 'safety'
  | 'provenance'
  | 'completeness';

export interface AiConfidenceEvidenceReference {
  readonly sourceCategory?: string;
  readonly sourceId?: string;
  readonly excerpt: string;
  readonly matchingRule?: string;
  readonly relationship?: GroundingEvidence['relationship'];
}

export interface AiConfidenceWarning {
  readonly code: string;
  readonly message: string;
  readonly suggestionId?: string;
  readonly factor?: AiConfidenceFactorName;
}

export interface AiConfidenceFactor {
  readonly name: AiConfidenceFactorName;
  readonly score: AiConfidenceLevel;
  readonly weight: number;
  readonly weightedScore: number;
  readonly reason: string;
  readonly evidence: readonly AiConfidenceEvidenceReference[];
  readonly warnings: readonly AiConfidenceWarning[];
}

export interface AiConfidenceOverride {
  readonly code:
    | 'CONFLICTING_GROUNDING'
    | 'SAFETY_REJECTED'
    | 'CRITICAL_SAFETY_THREAT'
    | 'PARSER_FAILURE'
    | 'INVALID_SUGGESTION';
  readonly reason: string;
  readonly score: AiConfidenceLevel;
  readonly suggestionId?: string;
}

export interface AiConfidenceCap {
  readonly code:
    | 'UNVERIFIED_GROUNDING_CAP'
    | 'REQUIRE_REVIEW_SAFETY_CAP'
    | 'PARTIALLY_GROUNDED_CAP'
    | 'MISSING_PROVENANCE_CAP'
    | 'RECOVERED_PARSER_CAP';
  readonly reason: string;
  readonly maxScore: AiConfidenceLevel;
  readonly suggestionId?: string;
}

export interface AiSuggestionConfidence {
  readonly suggestionId: string;
  readonly category: AiEnrichmentCategory;
  readonly score: AiConfidenceLevel;
  readonly label: AiConfidenceLabel;
  readonly factors: readonly AiConfidenceFactor[];
  readonly explanation: string;
  readonly warnings: readonly AiConfidenceWarning[];
  readonly appliedOverrides: readonly AiConfidenceOverride[];
  readonly appliedCaps: readonly AiConfidenceCap[];
}

export interface AiConfidenceSummary {
  readonly totalSuggestions: number;
  readonly scoredSuggestions: number;
  readonly zeroConfidenceSuggestions: number;
  readonly averageScore: AiConfidenceLevel;
  readonly medianScore: AiConfidenceLevel;
  readonly countsByLabel: Readonly<Record<AiConfidenceLabel, number>>;
  readonly countsByCategory: Readonly<Record<AiEnrichmentCategory, number>>;
  readonly countsByGroundingStatus: Readonly<Record<GroundingStatus, number>>;
}

export interface AiConfidenceFactorSummary {
  readonly name: AiConfidenceFactorName;
  readonly averageScore: AiConfidenceLevel;
  readonly weight: number;
}

export interface AiConfidenceReport {
  readonly overallScore: AiConfidenceLevel;
  readonly overallLabel: AiConfidenceLabel;
  readonly bySuggestion: readonly AiSuggestionConfidence[];
  readonly summary: AiConfidenceSummary;
  readonly factorSummaries: readonly AiConfidenceFactorSummary[];
  readonly warnings: readonly AiConfidenceWarning[];
  readonly appliedPolicies: readonly string[];
  readonly deterministicConfidence: AiConfidenceLevel;
  readonly separationStatement: string;
}

export interface AiConfidenceInput {
  readonly enrichedResult: AiEnrichedResult;
  readonly parserResult?: ParserResult<unknown>;
  readonly safety?: PostflightSafetyResult;
  readonly options?: AiConfidenceOptions;
}

export interface AiSuggestionConfidenceInput {
  readonly suggestions: readonly AiEnrichmentSuggestion[];
  readonly deterministicConfidence: AiConfidenceLevel;
  readonly parserResult?: ParserResult<unknown>;
  readonly safety?: PostflightSafetyResult;
  readonly options?: AiConfidenceOptions;
}

export interface AiConfidenceOptions {
  readonly policy?: Partial<AiConfidencePolicy>;
}

export interface AiConfidencePolicy {
  readonly factorWeights: Readonly<Record<AiConfidenceFactorName, number>>;
  readonly labelBoundaries: {
    readonly lowMin: number;
    readonly mediumMin: number;
    readonly highMin: number;
  };
  readonly groundingScores: Readonly<Record<GroundingStatus, number>>;
  readonly safetyScores: Readonly<Record<SafetyDisposition, number>>;
  readonly caps: {
    readonly unverifiedGrounding: number;
    readonly partiallyGrounded: number;
    readonly requireReviewSafety: number;
    readonly missingProvenance: number;
    readonly recoveredParser: number;
  };
  readonly specificity: {
    readonly minimumMeaningfulWords: number;
    readonly concreteWords: readonly string[];
    readonly vaguePatterns: readonly RegExp[];
  };
  readonly minimumEvidenceCount: number;
  readonly strictMode: boolean;
}

export interface AiConfidenceEngine {
  score(input: AiConfidenceInput): AiConfidenceReport;
}
