import { createEnrichmentReport, type AiEnrichedResult } from '../enrichment/index.js';
import { deepFreeze } from '../../core/deep-freeze.js';
import type { PipelineResult } from '../../core/requirements/pipeline.types.js';
import type { AiEnrichmentConfig } from '../config/index.js';

export const createDeterministicFallbackResult = (details: {
  readonly deterministic: PipelineResult;
  readonly reason: string;
  readonly enrichment?: Partial<AiEnrichmentConfig>;
  readonly mode?: 'deterministic-only' | 'ai-fallback';
}): AiEnrichedResult => {
  const categories = details.enrichment?.categories ?? [];
  const warnings = details.reason.length === 0 ? [] : [details.reason];
  return deepFreeze({
    deterministic: structuredClone(details.deterministic) as PipelineResult,
    aiSuggestions: [],
    enrichmentMode: details.mode ?? 'ai-fallback',
    warnings,
    report: createEnrichmentReport({
      mode: details.mode ?? 'ai-fallback',
      enabled: details.mode !== 'deterministic-only',
      includedCategories: categories,
      totalCandidates: 0,
      active: [],
      rejected: [],
      parserSuccess: false,
      warnings,
    }),
  }) as unknown as AiEnrichedResult;
};
