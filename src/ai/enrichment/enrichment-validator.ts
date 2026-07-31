import { EnrichmentError } from './enrichment-errors.js';
import type { RequirementsEnrichmentOutput } from './enrichment.types.js';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isStringArray = (value: unknown): value is readonly string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');

const hasString = (record: Record<string, unknown>, key: string): boolean =>
  typeof record[key] === 'string' && (record[key] as string).trim().length > 0;

const validateArray = (
  value: unknown,
  path: string,
  requiredStrings: readonly string[],
  optionalStringArrays: readonly string[] = []
): void => {
  if (!Array.isArray(value)) {
    throw new EnrichmentError({ code: 'INVALID_ENRICHMENT_OUTPUT', message: 'must be an array', path, value });
  }
  for (const [index, item] of value.entries()) {
    if (!isRecord(item)) {
      throw new EnrichmentError({ code: 'INVALID_ENRICHMENT_OUTPUT', message: 'must be an object', path: `${path}[${index}]`, value: item });
    }
    for (const key of requiredStrings) {
      if (!hasString(item, key)) {
        throw new EnrichmentError({ code: 'INVALID_ENRICHMENT_OUTPUT', message: 'must be a non-empty string', path: `${path}[${index}].${key}`, value: item[key] });
      }
    }
    for (const key of optionalStringArrays) {
      if (!isStringArray(item[key])) {
        throw new EnrichmentError({ code: 'INVALID_ENRICHMENT_OUTPUT', message: 'must be an array of strings', path: `${path}[${index}].${key}`, value: item[key] });
      }
    }
  }
};

export const validateRequirementsEnrichmentOutput = (
  value: unknown
): RequirementsEnrichmentOutput => {
  if (!isRecord(value)) {
    throw new EnrichmentError({ code: 'INVALID_ENRICHMENT_OUTPUT', message: 'must be an object', path: '$', value });
  }
  if (!hasString(value, 'templateId')) {
    throw new EnrichmentError({ code: 'INVALID_ENRICHMENT_OUTPUT', message: 'must be a non-empty string', path: '$.templateId', value: value.templateId });
  }
  if (!hasString(value, 'templateVersion')) {
    throw new EnrichmentError({ code: 'INVALID_ENRICHMENT_OUTPUT', message: 'must be a non-empty string', path: '$.templateVersion', value: value.templateVersion });
  }
  if (!hasString(value, 'executiveSummary')) {
    throw new EnrichmentError({ code: 'INVALID_ENRICHMENT_OUTPUT', message: 'must be a non-empty string', path: '$.executiveSummary', value: value.executiveSummary });
  }
  if (!isRecord(value.suggestions)) {
    throw new EnrichmentError({ code: 'INVALID_ENRICHMENT_OUTPUT', message: 'must be an object', path: '$.suggestions', value: value.suggestions });
  }

  validateArray(value.suggestions.risks, '$.suggestions.risks', ['description'], ['evidence']);
  validateArray(value.suggestions.missingRequirements, '$.suggestions.missingRequirements', ['requirement', 'reason']);
  validateArray(value.suggestions.architectureSuggestions, '$.suggestions.architectureSuggestions', ['suggestion', 'rationale']);
  validateArray(value.suggestions.technologySuggestions, '$.suggestions.technologySuggestions', ['technology', 'reason']);
  validateArray(value.suggestions.improvementRecommendations, '$.suggestions.improvementRecommendations', ['recommendation', 'benefit']);
  validateArray(value.suggestions.clarificationRecommendations, '$.suggestions.clarificationRecommendations', ['question', 'reason']);

  return value as unknown as RequirementsEnrichmentOutput;
};
