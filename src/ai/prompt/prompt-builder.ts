import type {
  AnalysisItem,
  RequirementItem,
} from '../../core/requirements/requirements.types.js';
import type { EnrichedClarificationQuestion } from '../../core/requirements/clarification.types.js';
import type { ValidationIssue } from '../../core/requirements/validation.types.js';
import {
  PromptError,
  type BuildPromptOptions,
  type BuiltPrompt,
  type JsonObject,
  type PromptBuilder,
  type PromptSection,
  type PromptTemplate,
  type TokenBudgetOptions,
  type TokenBudgetSection,
  type ValidatedRequirementsAnalysis,
} from './prompt.types.js';
import {
  DEFAULT_PROMPT_TEMPLATE_ID,
  createPromptTemplate,
  REQUIREMENTS_ENRICHMENT_TEMPLATE,
  stableStringifyJson,
} from './prompt-template.js';
import {
  createTokenBudget,
  estimateTokens,
  fitSectionsToTokenBudget,
} from './token-budget.js';

type SectionValues = Readonly<Record<string, string>>;

const normalizeTemplateId = (id: string): string =>
  id.trim().toLocaleLowerCase('en-US');

const promptInputError = (
  message: string,
  path: string,
  value: unknown
): never => {
  throw new PromptError({
    code: 'INVALID_PROMPT_INPUT',
    message,
    path,
    value,
  });
};

const templateNotFoundError = (id: string): never => {
  throw new PromptError({
    code: 'TEMPLATE_NOT_FOUND',
    message: `Prompt template '${id}' is not registered.`,
    path: '$.templateId',
    value: id,
  });
};

const resolveTemplate = (options: BuildPromptOptions): PromptTemplate => {
  if (options.template !== undefined) {
    const template = createPromptTemplate(options.template);
    if (
      options.templateId !== undefined &&
      normalizeTemplateId(options.templateId) !== normalizeTemplateId(template.id)
    ) {
      throw new PromptError({
        code: 'INVALID_TEMPLATE',
        message: 'templateId option does not match the supplied template id',
        path: '$.templateId',
        value: options.templateId,
      });
    }
    return template;
  }

  const templateId = options.templateId ?? DEFAULT_PROMPT_TEMPLATE_ID;
  if (options.registry !== undefined) {
    return options.registry.get(templateId) ?? templateNotFoundError(templateId);
  }
  if (normalizeTemplateId(templateId) !== normalizeTemplateId(DEFAULT_PROMPT_TEMPLATE_ID)) {
    templateNotFoundError(templateId);
  }
  return REQUIREMENTS_ENRICHMENT_TEMPLATE;
};

const itemValues = (items: readonly AnalysisItem[]): readonly string[] =>
  items.map((item) => item.value);

const formatItemList = (
  items: readonly AnalysisItem[],
  emptyMessage = ''
): string => {
  if (items.length === 0) return emptyMessage;
  return itemValues(items)
    .map((value, index) => `${index + 1}. ${value}`)
    .join('\n');
};

const formatRequirementList = (
  requirements: readonly RequirementItem[],
  emptyMessage: string
): string => {
  if (requirements.length === 0) return emptyMessage;
  return requirements
    .map(
      (requirement, index) =>
        `${index + 1}. [${requirement.modality}] ${requirement.value}`
    )
    .join('\n');
};

const formatLabeledBlock = (label: string, content: string): string =>
  content.trim().length === 0 ? '' : `${label}:\n${content}`;

const formatGoal = (analysis: ValidatedRequirementsAnalysis): string => {
  const deterministic = analysis.analysis;
  const goal = deterministic.projectGoal?.value ?? 'Not identified';
  const problem = deterministic.problemStatement?.value ?? 'Not identified';
  return [`Project goal: ${goal}`, `Problem statement: ${problem}`].join('\n');
};

const formatActors = (analysis: ValidatedRequirementsAnalysis): string => {
  const deterministic = analysis.analysis;
  const actors = formatItemList(deterministic.actors, 'No actors identified.');
  const stakeholders = formatItemList(deterministic.stakeholders);
  return [
    formatLabeledBlock('Actors', actors),
    formatLabeledBlock('Stakeholders', stakeholders),
  ]
    .filter((block) => block.length > 0)
    .join('\n\n');
};

const formatFunctionalRequirements = (
  analysis: ValidatedRequirementsAnalysis
): string =>
  formatRequirementList(
    analysis.analysis.functionalRequirements,
    'No functional requirements identified by deterministic analysis.'
  );

const formatBusinessRules = (analysis: ValidatedRequirementsAnalysis): string =>
  formatItemList(analysis.analysis.businessRules);

const formatConstraints = (analysis: ValidatedRequirementsAnalysis): string => {
  const deterministic = analysis.analysis;
  return [
    formatLabeledBlock('Constraints', formatItemList(deterministic.constraints)),
    formatLabeledBlock('Assumptions', formatItemList(deterministic.assumptions)),
    formatLabeledBlock(
      'Non-functional requirements',
      formatRequirementList(deterministic.nonFunctionalRequirements, '')
    ),
  ]
    .filter((block) => block.length > 0)
    .join('\n\n');
};

const formatClarificationQuestions = (
  questions: readonly EnrichedClarificationQuestion[]
): string => {
  if (questions.length === 0) return '';
  return questions
    .map(
      (question, index) =>
        `${index + 1}. [${question.priority}] ${question.question} ` +
        `(required: ${question.required ? 'yes' : 'no'}, category: ${question.category})`
    )
    .join('\n');
};

const formatValidationIssues = (issues: readonly ValidationIssue[]): string => {
  if (issues.length === 0) return '';
  return issues
    .map(
      (issue, index) =>
        `${index + 1}. [${issue.severity}] ${issue.code} at ${issue.path}: ${issue.message}`
    )
    .join('\n');
};

const countItems = (items: readonly AnalysisItem[]): number => items.length;

const formatMetadata = (analysis: ValidatedRequirementsAnalysis): string => {
  const deterministic = analysis.analysis;
  const metadata: JsonObject = {
    schemaVersion: deterministic.schemaVersion,
    analysisStatus: deterministic.status,
    analysisMode: deterministic.mode,
    aggregateConfidence: deterministic.confidence,
    scopeClassification: deterministic.scopeEvaluation.classification,
    validationStatus: analysis.validationReport.status,
    valid: analysis.valid,
    counts: {
      stakeholders: countItems(deterministic.stakeholders),
      actors: countItems(deterministic.actors),
      functionalRequirements: deterministic.functionalRequirements.length,
      nonFunctionalRequirements: deterministic.nonFunctionalRequirements.length,
      businessRules: countItems(deterministic.businessRules),
      constraints: countItems(deterministic.constraints),
      assumptions: countItems(deterministic.assumptions),
      entities: countItems(deterministic.entities),
      boundedContexts: countItems(deterministic.boundedContexts),
      domainEvents: countItems(deterministic.domainEvents),
      risks: countItems(deterministic.risks),
      ambiguities: countItems(deterministic.ambiguities),
      clarificationQuestions: analysis.clarificationQuestions.length,
      validationIssues: analysis.validationReport.issues.length,
    },
  };
  return stableStringifyJson(metadata);
};

const formatEntities = (analysis: ValidatedRequirementsAnalysis): string => {
  const deterministic = analysis.analysis;
  return [
    formatLabeledBlock('Entities', formatItemList(deterministic.entities)),
    formatLabeledBlock('Bounded contexts', formatItemList(deterministic.boundedContexts)),
    formatLabeledBlock('Domain events', formatItemList(deterministic.domainEvents)),
  ]
    .filter((block) => block.length > 0)
    .join('\n\n');
};

const formatNotes = (analysis: ValidatedRequirementsAnalysis): string => {
  const deterministic = analysis.analysis;
  return [
    formatLabeledBlock('Risks', formatItemList(deterministic.risks)),
    formatLabeledBlock('Ambiguities', formatItemList(deterministic.ambiguities)),
  ]
    .filter((block) => block.length > 0)
    .join('\n\n');
};

const originalInput = (analysis: ValidatedRequirementsAnalysis): string => {
  const raw = analysis.input.trim();
  if (raw.length > 0) return raw;
  return analysis.analysis.originalInput.trim();
};

const buildSectionValues = (
  analysis: ValidatedRequirementsAnalysis
): SectionValues => ({
  originalInput: originalInput(analysis),
  goal: formatGoal(analysis),
  functionalRequirements: formatFunctionalRequirements(analysis),
  actors: formatActors(analysis),
  businessRules: formatBusinessRules(analysis),
  constraints: formatConstraints(analysis),
  clarificationQuestions: formatClarificationQuestions(analysis.clarificationQuestions),
  validationIssues: formatValidationIssues(analysis.validationReport.issues),
  metadata: formatMetadata(analysis),
  entities: formatEntities(analysis),
  examples: '',
  notes: formatNotes(analysis),
});

const renderTemplateContent = (
  content: string,
  values: SectionValues
): string =>
  content.replace(/\{\{\s*([a-zA-Z0-9]+)\s*\}\}/gu, (_match, key: string) =>
    values[key] ?? ''
  );

const sortSectionsByPriority = (
  sections: readonly PromptSection[]
): readonly PromptSection[] =>
  Object.freeze(
    sections
      .map((section, index) => ({ section, index }))
      .sort((left, right) => {
        if (left.section.priority !== right.section.priority) {
          return left.section.priority - right.section.priority;
        }
        return left.index - right.index;
      })
      .map(({ section }) => section)
  );

const buildBudgetSections = (
  template: PromptTemplate,
  values: SectionValues
): readonly TokenBudgetSection[] =>
  sortSectionsByPriority(template.sections).map((section) => {
    const rendered = renderTemplateContent(section.content, values).trim();
    if (section.required && rendered.length === 0) {
      promptInputError(
        `required prompt section '${section.name}' rendered empty`,
        `$.sections.${section.name}`,
        section.name
      );
    }
    const content = rendered.length === 0 ? '' : `## ${section.name}\n${rendered}`;
    return {
      name: section.name,
      priority: section.priority,
      required: section.required,
      content,
      ...(section.maxTokens === undefined ? {} : { maxTokens: section.maxTokens }),
    };
  });

const validatePromptInput = (analysis: ValidatedRequirementsAnalysis): void => {
  if (typeof analysis !== 'object' || analysis === null) {
    promptInputError('analysis must be an object', '$', analysis);
  }
  if (typeof analysis.input !== 'string') {
    promptInputError('input must be a string', '$.input', analysis.input);
  }
  if (typeof analysis.analysis !== 'object' || analysis.analysis === null) {
    promptInputError('analysis.analysis must be an object', '$.analysis', analysis.analysis);
  }
  if (typeof analysis.analysis.originalInput !== 'string') {
    promptInputError(
      'analysis.originalInput must be a string',
      '$.analysis.originalInput',
      analysis.analysis.originalInput
    );
  }
  if (originalInput(analysis).length === 0) {
    promptInputError('original input must not be empty', '$.input', analysis.input);
  }
  if (!Array.isArray(analysis.clarificationQuestions)) {
    promptInputError(
      'clarificationQuestions must be an array',
      '$.clarificationQuestions',
      analysis.clarificationQuestions
    );
  }
  if (
    typeof analysis.validationReport !== 'object' ||
    analysis.validationReport === null
  ) {
    promptInputError(
      'validationReport must be an object',
      '$.validationReport',
      analysis.validationReport
    );
  }
  if (!Array.isArray(analysis.validationReport.issues)) {
    promptInputError(
      'validationReport.issues must be an array',
      '$.validationReport.issues',
      analysis.validationReport.issues
    );
  }
};

const tokenBudgetOptions = (
  template: PromptTemplate,
  options: BuildPromptOptions
): TokenBudgetOptions => ({
  ...(options.maximumContextTokens === undefined && template.maxTokens === undefined
    ? {}
    : { maximumContextTokens: options.maximumContextTokens ?? template.maxTokens }),
  ...(options.reservedOutputTokens === undefined
    ? {}
    : { reservedOutputTokens: options.reservedOutputTokens }),
  ...(options.reservedSystemTokens === undefined
    ? {}
    : { reservedSystemTokens: options.reservedSystemTokens }),
});

const systemMessageContent = (template: PromptTemplate): string =>
  [
    template.systemPrompt.trim(),
    '',
    'Expected JSON output schema:',
    stableStringifyJson(template.outputSchema),
  ].join('\n');

const userInstruction = (template: PromptTemplate): string =>
  [
    `Template: ${template.id}@${template.version}`,
    'Build additive requirements enrichment suggestions from the deterministic context below.',
    'Return only JSON that matches the schema embedded in the system message.',
    'Do not include markdown fences, explanations, or provider-specific metadata.',
  ].join('\n');

export const buildPrompt = (
  analysis: ValidatedRequirementsAnalysis,
  options: BuildPromptOptions = {}
): BuiltPrompt => {
  validatePromptInput(analysis);

  const template = resolveTemplate(options);
  const systemContent = systemMessageContent(template);
  const instruction = userInstruction(template);
  const values = buildSectionValues(analysis);
  const sections = buildBudgetSections(template, values);
  const reservedPromptTokens = estimateTokens(`${systemContent}\n\n${instruction}`);
  const budget = createTokenBudget(
    reservedPromptTokens,
    tokenBudgetOptions(template, options)
  );
  const budgetResult = fitSectionsToTokenBudget(sections, budget);
  const includedSections = budgetResult.sections
    .filter((section) => section.included)
    .map((section) => section.name);
  const excludedSections = budgetResult.sections
    .filter((section) => !section.included)
    .map((section) => section.name);
  const sectionBlocks = budgetResult.sections
    .filter((section) => section.included)
    .map((section) => section.content);
  const userContent = [instruction, ...sectionBlocks].join('\n\n');
  const messages = Object.freeze([
    Object.freeze({ role: 'system' as const, content: systemContent }),
    Object.freeze({ role: 'user' as const, content: userContent }),
  ]);

  return Object.freeze({
    messages,
    estimatedTokens: messages.reduce(
      (total, message) => total + estimateTokens(message.content),
      0
    ),
    templateId: template.id,
    templateVersion: template.version,
    includedSections: Object.freeze(includedSections),
    excludedSections: Object.freeze(excludedSections),
    warnings: budgetResult.warnings,
    tokenBudget: budgetResult.budget,
    trimReport: budgetResult.trimReport,
  });
};

export const createPromptBuilder = (
  options: BuildPromptOptions = {}
): PromptBuilder => ({
  build: (analysis, overrides = {}) =>
    buildPrompt(analysis, {
      ...options,
      ...overrides,
      ...(overrides.template === undefined ? { template: options.template } : {}),
      ...(overrides.registry === undefined ? { registry: options.registry } : {}),
    }),
});
