import {
  PromptError,
  type PromptSectionPriority,
  type PromptTrimmedSection,
  type TokenBudget,
  type TokenBudgetOptions,
  type TokenBudgetResult,
  type TokenBudgetSection,
  type TokenBudgetSectionResult,
} from './prompt.types.js';

export const DEFAULT_MAXIMUM_CONTEXT_TOKENS = 8192;
export const DEFAULT_RESERVED_OUTPUT_TOKENS = 2048;

const encoder = new TextEncoder();

interface MutableSectionPlan {
  readonly index: number;
  readonly name: string;
  readonly priority: PromptSectionPriority;
  readonly required: boolean;
  content: string;
  readonly originalTokens: number;
  retainedTokens: number;
  included: boolean;
  trimmed: boolean;
  reason?: PromptTrimmedSection['reason'];
}

const isNonNegativeInteger = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0;

const isPositiveInteger = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value > 0;

const isPromptSectionPriority = (value: unknown): value is PromptSectionPriority =>
  value === 0 || value === 1 || value === 2;

const failBudget = (message: string, path: string, value: unknown): never => {
  throw new PromptError({
    code: 'TOKEN_BUDGET_EXCEEDED',
    message,
    path,
    value,
  });
};

export const estimateTokens = (text: string): number => {
  if (text.length === 0) return 0;
  return Math.ceil(encoder.encode(text).byteLength / 4);
};

export const trimTextToTokenBudget = (text: string, maxTokens: number): string => {
  if (maxTokens <= 0) return '';
  if (estimateTokens(text) <= maxTokens) return text;

  const maxBytes = maxTokens * 4;
  let usedBytes = 0;
  let trimmed = '';
  for (const character of text) {
    const characterBytes = encoder.encode(character).byteLength;
    if (usedBytes + characterBytes > maxBytes) break;
    usedBytes += characterBytes;
    trimmed += character;
  }
  return trimmed.trimEnd();
};

export const createTokenBudget = (
  reservedSystemTokens: number,
  options: TokenBudgetOptions = {}
): TokenBudget => {
  const maximumContextTokens =
    options.maximumContextTokens ?? DEFAULT_MAXIMUM_CONTEXT_TOKENS;
  const reservedOutputTokens =
    options.reservedOutputTokens ?? DEFAULT_RESERVED_OUTPUT_TOKENS;
  const effectiveReservedSystemTokens = Math.max(
    reservedSystemTokens,
    options.reservedSystemTokens ?? 0
  );

  if (!isPositiveInteger(maximumContextTokens)) {
    failBudget(
      'maximum context tokens must be a positive integer',
      '$.maximumContextTokens',
      maximumContextTokens
    );
  }
  if (!isNonNegativeInteger(effectiveReservedSystemTokens)) {
    failBudget(
      'reserved system tokens must be a non-negative integer',
      '$.reservedSystemTokens',
      effectiveReservedSystemTokens
    );
  }
  if (!isNonNegativeInteger(reservedOutputTokens)) {
    failBudget(
      'reserved output tokens must be a non-negative integer',
      '$.reservedOutputTokens',
      reservedOutputTokens
    );
  }

  const availableContextTokens =
    maximumContextTokens - effectiveReservedSystemTokens - reservedOutputTokens;
  if (availableContextTokens < 0) {
    failBudget(
      'reserved tokens exceed the maximum context window',
      '$.availableContextTokens',
      availableContextTokens
    );
  }

  return {
    maximumContextTokens,
    reservedSystemTokens: effectiveReservedSystemTokens,
    reservedOutputTokens,
    availableContextTokens,
    sectionAllocations: Object.freeze({}),
  };
};

const validateBudgetSection = (
  section: TokenBudgetSection,
  index: number
): void => {
  const path = `$.sections[${index}]`;
  if (typeof section.name !== 'string' || section.name.trim().length === 0) {
    failBudget('section name must be a non-empty string', `${path}.name`, section.name);
  }
  if (!isPromptSectionPriority(section.priority)) {
    failBudget('invalid section priority', `${path}.priority`, section.priority);
  }
  if (typeof section.required !== 'boolean') {
    failBudget('section required flag must be boolean', `${path}.required`, section.required);
  }
  if (typeof section.content !== 'string') {
    failBudget('section content must be a string', `${path}.content`, section.content);
  }
  if (section.maxTokens !== undefined && !isNonNegativeInteger(section.maxTokens)) {
    failBudget(
      'section maxTokens must be a non-negative integer',
      `${path}.maxTokens`,
      section.maxTokens
    );
  }
};

const createInitialPlan = (
  section: TokenBudgetSection,
  index: number,
  trimmedSections: PromptTrimmedSection[]
): MutableSectionPlan => {
  validateBudgetSection(section, index);

  const normalizedContent = section.content.trim();
  const originalTokens = estimateTokens(normalizedContent);
  if (normalizedContent.length === 0) {
    trimmedSections.push({
      name: section.name,
      priority: section.priority,
      required: section.required,
      originalTokens,
      retainedTokens: 0,
      reason: 'empty',
    });
    return {
      index,
      name: section.name,
      priority: section.priority,
      required: section.required,
      content: '',
      originalTokens,
      retainedTokens: 0,
      included: false,
      trimmed: false,
      reason: 'empty',
    };
  }

  if (
    !section.required &&
    section.maxTokens !== undefined &&
    originalTokens > section.maxTokens
  ) {
    const content = trimTextToTokenBudget(normalizedContent, section.maxTokens);
    const retainedTokens = estimateTokens(content);
    trimmedSections.push({
      name: section.name,
      priority: section.priority,
      required: section.required,
      originalTokens,
      retainedTokens,
      reason: 'section-max-tokens',
    });
    return {
      index,
      name: section.name,
      priority: section.priority,
      required: section.required,
      content,
      originalTokens,
      retainedTokens,
      included: content.length > 0,
      trimmed: true,
      reason: 'section-max-tokens',
    };
  }

  return {
    index,
    name: section.name,
    priority: section.priority,
    required: section.required,
    content: normalizedContent,
    originalTokens,
    retainedTokens: originalTokens,
    included: true,
    trimmed: false,
  };
};

const toSectionResult = (plan: MutableSectionPlan): TokenBudgetSectionResult => ({
  name: plan.name,
  priority: plan.priority,
  required: plan.required,
  content: plan.content,
  originalTokens: plan.originalTokens,
  retainedTokens: plan.retainedTokens,
  included: plan.included,
  trimmed: plan.trimmed,
  ...(plan.reason === undefined ? {} : { reason: plan.reason }),
});

export const fitSectionsToTokenBudget = (
  sections: readonly TokenBudgetSection[],
  budget: TokenBudget
): TokenBudgetResult => {
  const trimmedSections: PromptTrimmedSection[] = [];
  const warnings: string[] = [];
  const plans = sections.map((section, index) =>
    createInitialPlan(section, index, trimmedSections)
  );

  for (const trimmed of trimmedSections) {
    if (trimmed.reason === 'section-max-tokens') {
      warnings.push(
        `Section '${trimmed.name}' was trimmed from ${trimmed.originalTokens} to ${trimmed.retainedTokens} tokens.`
      );
    }
  }

  const requiredTotal = plans
    .filter((plan) => plan.required && plan.included)
    .reduce((total, plan) => total + plan.retainedTokens, 0);
  if (requiredTotal > budget.availableContextTokens) {
    failBudget(
      'required sections exceed the available context window',
      '$.sections.required',
      requiredTotal
    );
  }

  let usedContextTokens = plans
    .filter((plan) => plan.included)
    .reduce((total, plan) => total + plan.retainedTokens, 0);

  const removable = plans
    .filter((plan) => plan.included && !plan.required)
    .sort((left, right) => {
      if (left.priority !== right.priority) return right.priority - left.priority;
      return right.index - left.index;
    });

  for (const plan of removable) {
    if (usedContextTokens <= budget.availableContextTokens) break;
    const removedTokens = plan.retainedTokens;
    plan.included = false;
    plan.trimmed = true;
    plan.reason = 'context-budget';
    plan.content = '';
    plan.retainedTokens = 0;
    usedContextTokens -= removedTokens;
    trimmedSections.push({
      name: plan.name,
      priority: plan.priority,
      required: plan.required,
      originalTokens: plan.originalTokens,
      retainedTokens: 0,
      reason: 'context-budget',
    });
    warnings.push(`Section '${plan.name}' was excluded to fit the token budget.`);
  }

  const sectionAllocations: Record<string, number> = {};
  for (const plan of plans) {
    sectionAllocations[plan.name] = plan.included ? plan.retainedTokens : 0;
  }

  const finalBudget: TokenBudget = {
    ...budget,
    sectionAllocations: Object.freeze(sectionAllocations),
  };

  return {
    budget: finalBudget,
    sections: Object.freeze(plans.map(toSectionResult)),
    trimReport: {
      maximumContextTokens: budget.maximumContextTokens,
      reservedSystemTokens: budget.reservedSystemTokens,
      reservedOutputTokens: budget.reservedOutputTokens,
      availableContextTokens: budget.availableContextTokens,
      usedContextTokens,
      sectionAllocations: finalBudget.sectionAllocations,
      trimmedSections: Object.freeze([...trimmedSections]),
    },
    warnings: Object.freeze([...warnings]),
  };
};
