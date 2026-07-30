import { deepFreeze } from '../../core/deep-freeze.js';
import { estimateTokens } from '../prompt/token-budget.js';
import {
  AiContextError,
  type AiContext,
  type AiContextReport,
  type AiContextSection,
  type AiContextTokenBudget,
  type AiContextTrimReport,
  type AiContextTrimResult,
  type AiContextTrimmedSection,
} from './context.types.js';
import { createAiContextReport } from './context-report.js';
import { sortContextSections } from './context-prioritizer.js';

interface MutableSectionPlan {
  readonly index: number;
  readonly section: AiContextSection;
  included: boolean;
  retainedTokens: number;
  reason?: AiContextTrimmedSection['reason'];
}

const DEFAULT_MAXIMUM_CONTEXT_TOKENS = 8192;

const isPositiveInteger = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value > 0;

const validateBudget = (budget: AiContextTokenBudget): void => {
  if (!isPositiveInteger(budget.maximumTokens)) {
    throw new AiContextError({
      code: 'TOKEN_BUDGET_EXCEEDED',
      message: 'maximum tokens must be a positive integer',
      path: '$.maximumTokens',
      value: budget.maximumTokens,
    });
  }
};

export const createAiContextTokenBudget = (
  maximumTokens = DEFAULT_MAXIMUM_CONTEXT_TOKENS
): AiContextTokenBudget => {
  const budget = { maximumTokens };
  validateBudget(budget);
  return deepFreeze(budget);
};

const createInitialPlan = (
  section: AiContextSection,
  index: number,
  removedSections: AiContextTrimmedSection[]
): MutableSectionPlan => {
  const normalizedContent = section.content.trim();
  const retainedTokens = estimateTokens(normalizedContent);

  if (normalizedContent.length === 0) {
    removedSections.push({
      name: section.name,
      title: section.title,
      priority: section.priority,
      required: section.required,
      originalTokens: section.estimatedTokens,
      retainedTokens: 0,
      estimatedSavedTokens: section.estimatedTokens,
      reason: 'empty',
    });
    return {
      index,
      section,
      included: false,
      retainedTokens: 0,
      reason: 'empty',
    };
  }

  return {
    index,
    section: {
      ...section,
      content: normalizedContent,
      estimatedTokens: retainedTokens,
    },
    included: true,
    retainedTokens,
  };
};

const toSection = (plan: MutableSectionPlan): AiContextSection => ({
  ...plan.section,
  content: plan.included ? plan.section.content : '',
  estimatedTokens: plan.included ? plan.retainedTokens : 0,
});

export const fitAiContextSectionsToTokenBudget = (
  sections: readonly AiContextSection[],
  budget: AiContextTokenBudget
): {
  readonly sections: readonly AiContextSection[];
  readonly trimReport: AiContextTrimReport;
  readonly report: AiContextReport;
  readonly warnings: readonly string[];
} => {
  validateBudget(budget);

  const removedSections: AiContextTrimmedSection[] = [];
  const warnings: string[] = [];
  const orderedSections = sortContextSections(sections);
  const plans = orderedSections.map((section, index) =>
    createInitialPlan(section, index, removedSections)
  );

  const requiredTokens = plans
    .filter((plan) => plan.section.required && plan.included)
    .reduce((total, plan) => total + plan.retainedTokens, 0);

  if (requiredTokens > budget.maximumTokens) {
    throw new AiContextError({
      code: 'TOKEN_BUDGET_EXCEEDED',
      message: 'required context sections exceed the maximum context tokens',
      path: '$.sections.required',
      value: requiredTokens,
    });
  }

  let usedTokens = plans
    .filter((plan) => plan.included)
    .reduce((total, plan) => total + plan.retainedTokens, 0);

  const removable = plans
    .filter((plan) => plan.included && !plan.section.required)
    .sort((left, right) => {
      if (left.section.priority !== right.section.priority) {
        return right.section.priority - left.section.priority;
      }
      return right.index - left.index;
    });

  for (const plan of removable) {
    if (usedTokens <= budget.maximumTokens) break;

    const removedTokens = plan.retainedTokens;
    plan.included = false;
    plan.retainedTokens = 0;
    plan.reason = 'context-budget';
    usedTokens -= removedTokens;
    removedSections.push({
      name: plan.section.name,
      title: plan.section.title,
      priority: plan.section.priority,
      required: plan.section.required,
      originalTokens: plan.section.estimatedTokens,
      retainedTokens: 0,
      estimatedSavedTokens: removedTokens,
      reason: 'context-budget',
    });
    warnings.push(`Section '${plan.section.title}' was excluded to fit the context token budget.`);
  }

  const finalSections = sortContextSections(
    plans.filter((plan) => plan.included).map(toSection)
  );
  const estimatedTokens = finalSections.reduce(
    (total, section) => total + section.estimatedTokens,
    0
  );
  const trimmedTokens = removedSections.reduce(
    (total, section) => total + section.estimatedSavedTokens,
    0
  );
  const trimReport: AiContextTrimReport = {
    maximumTokens: budget.maximumTokens,
    estimatedTokens: sections.reduce(
      (total, section) => total + section.estimatedTokens,
      0
    ),
    usedTokens: estimatedTokens,
    trimmedTokens,
    removedSections,
  };
  const report = createAiContextReport(finalSections, removedSections, estimatedTokens, warnings, {
    total: 0,
    errors: 0,
    warnings: 0,
    infos: 0,
  });

  return deepFreeze({
    sections: finalSections,
    trimReport,
    report,
    warnings,
  });
};

export const trimAiContext = (
  context: AiContext,
  budget: AiContextTokenBudget
): AiContextTrimResult => {
  const result = fitAiContextSectionsToTokenBudget(context.sections, budget);
  const warnings = [...context.warnings, ...result.warnings];
  const trimmedContext: AiContext = {
    ...context,
    sections: result.sections,
    estimatedTokens: result.trimReport.usedTokens,
    warnings,
  };

  return deepFreeze({
    context: trimmedContext,
    trimReport: result.trimReport,
    report: createAiContextReport(
      result.sections,
      result.trimReport.removedSections,
      result.trimReport.usedTokens,
      warnings,
      context.validation.summary
    ),
    warnings,
  });
};
