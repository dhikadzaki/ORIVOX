import { createDefaultAiEngine, type AiEngine, type AiExecutionResult } from '../../ai/orchestrator/index.js';
import { resolveAiConfig } from '../../ai/config/index.js';
import type { RequirementsAnalysis, RequirementsAiSuggestions } from '../../core/requirements/index.js';

const sectionFromCategory = (category: string): string => {
  switch (category) {
    case 'executive-summary': return 'projectGoal';
    case 'requirement-summary': return 'functionalRequirements';
    case 'risk-suggestion': return 'risks';
    case 'missing-requirement': return 'functionalRequirements';
    case 'architecture-suggestion': return 'constraints';
    case 'technology-suggestion': return 'constraints';
    case 'clarification-recommendation': return 'clarificationQuestions';
    default: return 'functionalRequirements';
  }
};

export const runAiEngineForRequirements = async (
  analysis: RequirementsAnalysis,
  options?: { providerId?: string; model?: string; signal?: AbortSignal }
): Promise<{
  suggestions: RequirementsAiSuggestions;
  warnings: readonly string[];
}> => {
  const config = resolveAiConfig(options?.providerId ? { provider: { name: options.providerId } } as never : undefined);
  if (config.provider.name === 'noop') {
    return { suggestions: {}, warnings: ['No AI provider configured; using deterministic analysis only.'] };
  }

  const engine: AiEngine = createDefaultAiEngine(
    config.provider.name === 'noop' ? undefined : { defaultConfig: config }
  );
  let result: AiExecutionResult;

  try {
    result = await engine.execute(
      {
        requirements: analysis as unknown as Parameters<typeof engine.execute>[0]['requirements'],
        providerId: options?.providerId,
        model: options?.model,
        signal: options?.signal,
        mode: 'ai-enabled',
      },
      { enrichment: { enabled: true, categories: [] } }
    );
  } catch {
    return { suggestions: {}, warnings: ['AI engine execution failed; using deterministic analysis only.'] };
  }

  const enriched = result.enriched;
  if (!enriched || enriched.aiSuggestions.length === 0) {
    return { suggestions: {}, warnings: ['AI enrichment returned no suggestions.'] };
  }

  const suggestions: RequirementsAiSuggestions = {};
  const stringArrays: Record<string, string[]> = {};
  const seen = new Set<string>();
  const warnings: string[] = [];

  for (const suggestion of enriched.aiSuggestions) {
    const section = sectionFromCategory(suggestion.category);
    const dedupKey = `${section}:${suggestion.value}`;
    if (seen.has(dedupKey) || suggestion.status === 'rejected') continue;
    seen.add(dedupKey);

    if (section === 'projectGoal' || section === 'problemStatement') {
      (suggestions as Record<string, string | undefined>)[section] = suggestion.value;
    } else {
      if (!stringArrays[section]) stringArrays[section] = [];
      stringArrays[section].push(suggestion.value);
    }
  }

  for (const [key, values] of Object.entries(stringArrays)) {
    (suggestions as Record<string, string[]>)[key] = values;
  }

  warnings.push(`AI engine produced ${enriched.aiSuggestions.length} raw suggestion(s); none confirmed.`);

  return { suggestions, warnings };
};
