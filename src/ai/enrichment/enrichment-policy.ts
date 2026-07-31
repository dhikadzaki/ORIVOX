import { DEFAULT_AI_CONFIG, type AiEnrichmentCategory, type AiEnrichmentConfig } from '../config/index.js';
import { EnrichmentError } from './enrichment-errors.js';

export const SUPPORTED_ENRICHMENT_CATEGORIES = Object.freeze([
  'executive-summary',
  'requirement-summary',
  'risk-suggestion',
  'missing-requirement',
  'architecture-suggestion',
  'technology-suggestion',
  'improvement-recommendation',
  'clarification-recommendation',
] as const satisfies readonly AiEnrichmentCategory[]);

const CATEGORY_SET = new Set<AiEnrichmentCategory>(SUPPORTED_ENRICHMENT_CATEGORIES);

const failConfig = (message: string, path: string, value: unknown): never => {
  throw new EnrichmentError({
    code: 'ENRICHMENT_CONFIGURATION_ERROR',
    message,
    path,
    value,
  });
};

export const isAiEnrichmentCategory = (value: unknown): value is AiEnrichmentCategory =>
  typeof value === 'string' && CATEGORY_SET.has(value as AiEnrichmentCategory);

export const resolveEnrichmentConfig = (
  input: Partial<AiEnrichmentConfig> = {}
): AiEnrichmentConfig => {
  const enabled = input.enabled ?? DEFAULT_AI_CONFIG.enrichment.enabled;
  const maxPerCategory = input.maxPerCategory ?? DEFAULT_AI_CONFIG.enrichment.maxPerCategory;
  const categories = input.categories ?? (enabled ? SUPPORTED_ENRICHMENT_CATEGORIES : DEFAULT_AI_CONFIG.enrichment.categories);

  if (typeof enabled !== 'boolean') {
    failConfig('enabled must be a boolean', '$.enabled', enabled);
  }
  if (!Number.isInteger(maxPerCategory) || maxPerCategory < 0 || maxPerCategory > 100) {
    failConfig('maxPerCategory must be an integer between 0 and 100', '$.maxPerCategory', maxPerCategory);
  }
  if (!Array.isArray(categories)) {
    failConfig('categories must be an array', '$.categories', categories);
  }

  const requested = new Set<AiEnrichmentCategory>();
  for (const [index, category] of categories.entries()) {
    if (!isAiEnrichmentCategory(category)) {
      failConfig('unsupported enrichment category', `$.categories[${index}]`, category);
    }
    requested.add(category);
  }

  return Object.freeze({
    enabled,
    categories: SUPPORTED_ENRICHMENT_CATEGORIES.filter((category) => requested.has(category)),
    maxPerCategory,
  });
};

export const categorySortIndex = (category: AiEnrichmentCategory): number =>
  SUPPORTED_ENRICHMENT_CATEGORIES.indexOf(category);
