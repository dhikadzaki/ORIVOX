import type { ParserMetadata } from '../parser/index.js';
import type { EnrichmentSuggestionDraft, RequirementsEnrichmentOutput } from './enrichment.types.js';
import { normalizeEnrichmentText, normalizeEvidence } from './enrichment-normalizer.js';

const nonEmptyDraft = (draft: EnrichmentSuggestionDraft): EnrichmentSuggestionDraft | undefined => {
  const value = normalizeEnrichmentText(draft.value);
  const detail = draft.detail === undefined ? undefined : normalizeEnrichmentText(draft.detail);
  if (value.length === 0) return undefined;
  return {
    category: draft.category,
    value,
    ...(detail === undefined || detail.length === 0 ? {} : { detail }),
    evidence: normalizeEvidence(draft.evidence),
    primaryPath: draft.primaryPath,
  };
};

export const mapRequirementsEnrichmentOutput = (
  output: RequirementsEnrichmentOutput
): readonly EnrichmentSuggestionDraft[] => {
  const drafts: (EnrichmentSuggestionDraft | undefined)[] = [
    nonEmptyDraft({
      category: 'executive-summary',
      value: output.executiveSummary,
      evidence: [],
      primaryPath: '$.executiveSummary',
    }),
    ...output.suggestions.risks.map((risk, index) => nonEmptyDraft({
      category: 'risk-suggestion',
      value: risk.description,
      evidence: risk.evidence,
      primaryPath: `$.suggestions.risks[${index}].description`,
    })),
    ...output.suggestions.missingRequirements.map((item, index) => nonEmptyDraft({
      category: 'missing-requirement',
      value: item.requirement,
      detail: item.reason,
      evidence: [item.reason],
      primaryPath: `$.suggestions.missingRequirements[${index}].requirement`,
    })),
    ...output.suggestions.architectureSuggestions.map((item, index) => nonEmptyDraft({
      category: 'architecture-suggestion',
      value: item.suggestion,
      detail: item.rationale,
      evidence: [item.rationale],
      primaryPath: `$.suggestions.architectureSuggestions[${index}].suggestion`,
    })),
    ...output.suggestions.technologySuggestions.map((item, index) => nonEmptyDraft({
      category: 'technology-suggestion',
      value: item.technology,
      detail: item.reason,
      evidence: [item.reason],
      primaryPath: `$.suggestions.technologySuggestions[${index}].technology`,
    })),
    ...output.suggestions.improvementRecommendations.map((item, index) => nonEmptyDraft({
      category: 'improvement-recommendation',
      value: item.recommendation,
      detail: item.benefit,
      evidence: [item.benefit],
      primaryPath: `$.suggestions.improvementRecommendations[${index}].recommendation`,
    })),
    ...output.suggestions.clarificationRecommendations.map((item, index) => nonEmptyDraft({
      category: 'clarification-recommendation',
      value: item.question,
      detail: item.reason,
      evidence: [item.reason],
      primaryPath: `$.suggestions.clarificationRecommendations[${index}].question`,
    })),
  ];

  return Object.freeze(drafts.filter((draft): draft is EnrichmentSuggestionDraft => draft !== undefined));
};

export const templateMetadata = (output: RequirementsEnrichmentOutput, metadata: ParserMetadata): {
  readonly provider: string;
  readonly model?: string;
  readonly templateId: string;
  readonly templateVersion: string;
} => ({
  provider: metadata.provider,
  ...(metadata.model === undefined ? {} : { model: metadata.model }),
  templateId: output.templateId,
  templateVersion: output.templateVersion,
});
