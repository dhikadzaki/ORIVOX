import type { AiEnrichmentCategory, AiEnrichmentConfig } from '../config/index.js';
import type { AiConfidenceReport } from '../confidence/confidence.types.js';
import type { AiContext } from '../context/index.js';
import type { ParserResult } from '../parser/index.js';
import type { PostflightSafetyResult, GroundingStatus, SafetyDisposition } from '../safety/index.js';
import type { PipelineResult } from '../../core/requirements/pipeline.types.js';

export type EnrichmentMode = 'deterministic-only' | 'ai-enriched' | 'ai-fallback';

export type AiEnrichmentSuggestionStatus = 'suggested' | 'accepted' | 'rejected';

export interface RequirementsEnrichmentOutput {
  readonly templateId: string;
  readonly templateVersion: string;
  readonly executiveSummary: string;
  readonly suggestions: {
    readonly risks: readonly { readonly description: string; readonly evidence: readonly string[] }[];
    readonly missingRequirements: readonly { readonly requirement: string; readonly reason: string }[];
    readonly architectureSuggestions: readonly { readonly suggestion: string; readonly rationale: string }[];
    readonly technologySuggestions: readonly { readonly technology: string; readonly reason: string }[];
    readonly improvementRecommendations: readonly { readonly recommendation: string; readonly benefit: string }[];
    readonly clarificationRecommendations: readonly { readonly question: string; readonly reason: string }[];
  };
}

export interface AiEnrichmentProvenance {
  readonly provider: string;
  readonly model?: string;
  readonly timestamp: string;
  readonly parserPath: string;
  readonly templateId?: string;
  readonly templateVersion?: string;
}

export interface AiEnrichmentSuggestion {
  readonly id: string;
  readonly category: AiEnrichmentCategory;
  readonly value: string;
  readonly detail?: string;
  readonly confidence: number;
  readonly provenance: AiEnrichmentProvenance;
  readonly evidence?: readonly string[];
  readonly groundingStatus: GroundingStatus;
  readonly warnings: readonly string[];
  readonly status: AiEnrichmentSuggestionStatus;
  readonly rejectionReason?: string;
}

export interface EnrichmentSuggestionDraft {
  readonly category: AiEnrichmentCategory;
  readonly value: string;
  readonly detail?: string;
  readonly evidence: readonly string[];
  readonly primaryPath: string;
}

export interface EnrichmentReport {
  readonly mode: EnrichmentMode;
  readonly enabled: boolean;
  readonly includedCategories: readonly AiEnrichmentCategory[];
  readonly skippedCategories: readonly AiEnrichmentCategory[];
  readonly totalCandidates: number;
  readonly activeSuggestions: number;
  readonly rejectedSuggestions: number;
  readonly byCategory: Readonly<Record<AiEnrichmentCategory, number>>;
  readonly parserSuccess: boolean;
  readonly safetyDisposition?: SafetyDisposition;
  readonly safetyPassed?: boolean;
  readonly groundingSummary?: PostflightSafetyResult['grounding']['summary'];
  readonly warnings: readonly string[];
  readonly rejected: readonly AiEnrichmentSuggestion[];
}

export interface AiEnrichedResult {
  readonly deterministic: PipelineResult;
  readonly aiSuggestions: readonly AiEnrichmentSuggestion[];
  readonly executiveSummary?: string;
  readonly enrichmentMode: EnrichmentMode;
  readonly warnings: readonly string[];
  readonly safetyLog?: readonly PostflightSafetyResult['report'][];
  readonly confidenceReport?: AiConfidenceReport;
  readonly report: EnrichmentReport;
}

export interface EnrichAiResultInput<T = RequirementsEnrichmentOutput> {
  readonly deterministic: PipelineResult;
  readonly parserResult?: ParserResult<T>;
  readonly safety?: PostflightSafetyResult;
  readonly context?: AiContext;
  readonly config?: Partial<AiEnrichmentConfig>;
  readonly now?: string;
}

export interface AiEnrichmentEngine {
  enrich<T = RequirementsEnrichmentOutput>(input: EnrichAiResultInput<T>): AiEnrichedResult;
}
