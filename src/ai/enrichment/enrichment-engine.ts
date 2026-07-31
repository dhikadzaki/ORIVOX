import { deepFreeze } from '../../core/deep-freeze.js';
import { createStableRequirementId } from '../../core/requirements/requirements-id.js';
import { applyAiConfidenceToSuggestions, scoreAiSuggestions } from '../confidence/confidence-engine.js';
import type { AiEnrichmentCategory } from '../config/index.js';
import type { GroundingClaimResult, GroundingStatus } from '../safety/index.js';
import { deduplicateEnrichmentSuggestions, sortEnrichmentSuggestions } from './enrichment-deduplicator.js';
import { EnrichmentError } from './enrichment-errors.js';
import { mapRequirementsEnrichmentOutput, templateMetadata } from './enrichment-mapper.js';
import { normalizeEvidence } from './enrichment-normalizer.js';
import { resolveEnrichmentConfig } from './enrichment-policy.js';
import { createEnrichmentReport } from './enrichment-report.js';
import type {
  AiEnrichedResult,
  AiEnrichmentEngine,
  AiEnrichmentSuggestion,
  EnrichAiResultInput,
  EnrichmentMode,
  EnrichmentSuggestionDraft,
  RequirementsEnrichmentOutput,
} from './enrichment.types.js';
import { validateRequirementsEnrichmentOutput } from './enrichment-validator.js';

const timestampNow = (): string => new Date().toISOString();

const deterministicClone = (input: EnrichAiResultInput<unknown>): EnrichAiResultInput['deterministic'] =>
  structuredClone(input.deterministic);

const groundingWarning = (status: GroundingStatus): string | undefined => {
  if (status === 'unverified') return 'Suggestion is unverified and must remain additive until reviewed.';
  if (status === 'partially-grounded') return 'Suggestion is only partially grounded in deterministic requirements.';
  return undefined;
};

const claimForDraft = (
  claims: readonly GroundingClaimResult[],
  draft: EnrichmentSuggestionDraft
): GroundingClaimResult | undefined =>
  claims.find((claim) => claim.path === draft.primaryPath);

const evidenceForDraft = (
  draft: EnrichmentSuggestionDraft,
  claim: GroundingClaimResult | undefined
): readonly string[] => {
  const groundingEvidence = claim?.evidence.map((evidence) => evidence.excerpt) ?? [];
  return normalizeEvidence([...draft.evidence, ...groundingEvidence]);
};

const suggestionId = (draft: EnrichmentSuggestionDraft): string =>
  createStableRequirementId('ai-enrichment', JSON.stringify({
    category: draft.category,
    value: draft.value,
    detail: draft.detail ?? '',
  }));

const buildSuggestion = (details: {
  readonly draft: EnrichmentSuggestionDraft;
  readonly output: RequirementsEnrichmentOutput;
  readonly input: EnrichAiResultInput<unknown>;
  readonly timestamp: string;
  readonly claim?: GroundingClaimResult;
  readonly rejected: boolean;
  readonly rejectionReason?: string;
}): AiEnrichmentSuggestion => {
  const status = details.claim?.status ?? 'unverified';
  const warning = details.rejected ? undefined : groundingWarning(status);
  const metadata = templateMetadata(details.output, details.input.parserResult?.metadata ?? { provider: 'unknown' });
  const evidence = evidenceForDraft(details.draft, details.claim);

  return deepFreeze({
    id: suggestionId(details.draft),
    category: details.draft.category,
    value: details.draft.value,
    ...(details.draft.detail === undefined ? {} : { detail: details.draft.detail }),
    confidence: 0,
    provenance: {
      provider: metadata.provider,
      ...(metadata.model === undefined ? {} : { model: metadata.model }),
      timestamp: details.timestamp,
      parserPath: details.draft.primaryPath,
      templateId: metadata.templateId,
      templateVersion: metadata.templateVersion,
    },
    ...(evidence.length === 0 ? {} : { evidence }),
    groundingStatus: status,
    warnings: warning === undefined ? [] : [warning],
    status: details.rejected ? 'rejected' : 'suggested',
    ...(details.rejectionReason === undefined ? {} : { rejectionReason: details.rejectionReason }),
  });
};

const rejectAll = (details: {
  readonly drafts: readonly EnrichmentSuggestionDraft[];
  readonly output: RequirementsEnrichmentOutput;
  readonly input: EnrichAiResultInput<unknown>;
  readonly timestamp: string;
  readonly reason: string;
}): readonly AiEnrichmentSuggestion[] =>
  deduplicateEnrichmentSuggestions(details.drafts.map((draft) => buildSuggestion({
    draft,
    output: details.output,
    input: details.input,
    timestamp: details.timestamp,
    rejected: true,
    rejectionReason: details.reason,
  })));

const applyCategoryLimit = (details: {
  readonly active: readonly AiEnrichmentSuggestion[];
  readonly maxPerCategory: number;
}): {
  readonly active: readonly AiEnrichmentSuggestion[];
  readonly rejected: readonly AiEnrichmentSuggestion[];
} => {
  const counts = new Map<AiEnrichmentCategory, number>();
  const active: AiEnrichmentSuggestion[] = [];
  const rejected: AiEnrichmentSuggestion[] = [];
  for (const suggestion of details.active) {
    const count = counts.get(suggestion.category) ?? 0;
    if (count >= details.maxPerCategory) {
      rejected.push(deepFreeze({
        ...suggestion,
        confidence: 0,
        status: 'rejected' as const,
        rejectionReason: `Category limit ${details.maxPerCategory} exceeded.`,
      }));
      continue;
    }
    counts.set(suggestion.category, count + 1);
    active.push(suggestion);
  }
  return {
    active: sortEnrichmentSuggestions(active),
    rejected: sortEnrichmentSuggestions(rejected),
  };
};

const finalize = (details: {
  readonly input: EnrichAiResultInput<unknown>;
  readonly mode: EnrichmentMode;
  readonly enabled: boolean;
  readonly categories: readonly AiEnrichmentCategory[];
  readonly totalCandidates: number;
  readonly active: readonly AiEnrichmentSuggestion[];
  readonly rejected: readonly AiEnrichmentSuggestion[];
  readonly parserSuccess: boolean;
  readonly warnings: readonly string[];
}): AiEnrichedResult => {
  const active = applyAiConfidenceToSuggestions({
    suggestions: details.active,
    deterministicConfidence: details.input.deterministic.analysis.confidence,
    parserResult: details.input.parserResult,
    safety: details.input.safety,
  });
  const confidenceReport = scoreAiSuggestions({
    suggestions: active,
    deterministicConfidence: details.input.deterministic.analysis.confidence,
    parserResult: details.input.parserResult,
    safety: details.input.safety,
  });
  const executiveSummary = active.find((suggestion) => suggestion.category === 'executive-summary')?.value;
  const report = createEnrichmentReport({
    mode: details.mode,
    enabled: details.enabled,
    includedCategories: details.categories,
    totalCandidates: details.totalCandidates,
    active,
    rejected: details.rejected,
    parserSuccess: details.parserSuccess,
    safety: details.input.safety,
    warnings: details.warnings,
  });

  const result: AiEnrichedResult = {
    deterministic: deterministicClone(details.input),
    aiSuggestions: active,
    ...(executiveSummary === undefined ? {} : { executiveSummary }),
    enrichmentMode: details.mode,
    warnings: details.warnings,
    ...(details.input.safety === undefined ? {} : { safetyLog: [details.input.safety.report] }),
    confidenceReport,
    report,
  };
  return deepFreeze(result) as AiEnrichedResult;
};

export const enrichAiResult = <T = RequirementsEnrichmentOutput>(
  input: EnrichAiResultInput<T>
): AiEnrichedResult => {
  if (input.deterministic === undefined) {
    throw new EnrichmentError({
      code: 'INVALID_ENRICHMENT_INPUT',
      message: 'deterministic requirements result is required',
      path: '$.deterministic',
      value: input.deterministic,
    });
  }

  const config = resolveEnrichmentConfig(input.config);
  if (!config.enabled) {
    return finalize({
      input,
      mode: 'deterministic-only',
      enabled: false,
      categories: config.categories,
      totalCandidates: 0,
      active: [],
      rejected: [],
      parserSuccess: input.parserResult?.success ?? false,
      warnings: [],
    });
  }

  const warnings: string[] = [];
  const parserResult = input.parserResult;
  if (parserResult === undefined || !parserResult.success || parserResult.data === undefined) {
    warnings.push(parserResult?.error ?? 'AI enrichment output was not parsed; deterministic result is preserved.');
    return finalize({
      input,
      mode: 'ai-fallback',
      enabled: true,
      categories: config.categories,
      totalCandidates: 0,
      active: [],
      rejected: [],
      parserSuccess: parserResult?.success ?? false,
      warnings,
    });
  }

  let output: RequirementsEnrichmentOutput;
  try {
    output = validateRequirementsEnrichmentOutput(parserResult.data);
  } catch (error) {
    warnings.push(error instanceof Error ? error.message : 'AI enrichment output failed validation.');
    return finalize({
      input,
      mode: 'ai-fallback',
      enabled: true,
      categories: config.categories,
      totalCandidates: 0,
      active: [],
      rejected: [],
      parserSuccess: true,
      warnings,
    });
  }

  const categorySet = new Set(config.categories);
  const timestamp = input.now ?? timestampNow();
  const drafts = mapRequirementsEnrichmentOutput(output).filter((draft) => categorySet.has(draft.category));

  if (input.safety === undefined) {
    warnings.push('Postflight safety result was not supplied; AI enrichment was not activated.');
    const rejected = rejectAll({ drafts, output, input, timestamp, reason: 'Missing postflight safety result.' });
    return finalize({
      input,
      mode: 'ai-fallback',
      enabled: true,
      categories: config.categories,
      totalCandidates: drafts.length,
      active: [],
      rejected,
      parserSuccess: true,
      warnings,
    });
  }

  if (!input.safety.passed) {
    warnings.push(`Postflight safety disposition '${input.safety.disposition}' blocked AI enrichment.`);
    const rejected = rejectAll({ drafts, output, input, timestamp, reason: `Postflight safety disposition '${input.safety.disposition}'.` });
    return finalize({
      input,
      mode: 'ai-fallback',
      enabled: true,
      categories: config.categories,
      totalCandidates: drafts.length,
      active: [],
      rejected,
      parserSuccess: true,
      warnings,
    });
  }

  const built = drafts.map((draft) => {
    const claim = claimForDraft(input.safety?.grounding.claims ?? [], draft);
    const rejected = claim?.status === 'conflicting';
    return buildSuggestion({
      draft,
      output,
      input,
      timestamp,
      ...(claim === undefined ? {} : { claim }),
      rejected,
      ...(rejected ? { rejectionReason: 'Conflicts with deterministic requirements.' } : {}),
    });
  });

  const deduplicated = deduplicateEnrichmentSuggestions(built);
  const activeBeforeLimit = deduplicated.filter((suggestion) => suggestion.status === 'suggested');
  const rejectedBeforeLimit = deduplicated.filter((suggestion) => suggestion.status === 'rejected');
  const limited = applyCategoryLimit({ active: activeBeforeLimit, maxPerCategory: config.maxPerCategory });
  const active = limited.active;
  const rejected = sortEnrichmentSuggestions([...rejectedBeforeLimit, ...limited.rejected]);
  const unverified = active.filter((suggestion) => suggestion.groundingStatus === 'unverified').length;
  if (unverified > 0) warnings.push(`${unverified} AI suggestion(s) are unverified and remain suggestions only.`);

  return finalize({
    input,
    mode: 'ai-enriched',
    enabled: true,
    categories: config.categories,
    totalCandidates: drafts.length,
    active,
    rejected,
    parserSuccess: true,
    warnings,
  });
};

export const createAiEnrichmentEngine = (): AiEnrichmentEngine => ({
  enrich: (input) => enrichAiResult(input),
});
