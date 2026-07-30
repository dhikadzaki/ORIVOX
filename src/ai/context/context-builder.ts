import { deepFreeze } from '../../core/deep-freeze.js';
import type { EnrichedClarificationQuestion } from '../../core/requirements/clarification.types.js';
import type {
  AnalysisItem,
  RequirementItem,
} from '../../core/requirements/requirements.types.js';
import type { ValidationIssue } from '../../core/requirements/validation.types.js';
import { estimateTokens } from '../prompt/token-budget.js';
import {
  type AiContext,
  type AiContextBuildResult,
  type AiContextMetadata,
  type AiContextSection,
  type AiContextInput,
  type BuildAiContextOptions,
  type ContextSectionName,
} from './context.types.js';
import { priorityForContextSection, isRequiredContextSection } from './context-prioritizer.js';
import { createAiContextReport } from './context-report.js';
import {
  createAiContextTokenBudget,
  fitAiContextSectionsToTokenBudget,
} from './context-trimmer.js';
import { validateAiContext, validateAiContextInput } from './context-validator.js';

type StableJson =
  | string
  | number
  | boolean
  | null
  | readonly StableJson[]
  | { readonly [key: string]: StableJson };

const itemValues = (items: readonly AnalysisItem[]): readonly string[] =>
  items.map((item) => item.value.trim()).filter((value) => value.length > 0);

const requirementValues = (items: readonly RequirementItem[]): readonly string[] =>
  items.map((item) => item.value.trim()).filter((value) => value.length > 0);

const formatItemList = (items: readonly string[]): string =>
  items.map((value, index) => `${index + 1}. ${value}`).join('\n');

const formatRequirementList = (items: readonly RequirementItem[]): string => {
  if (items.length === 0) return '';
  return items
    .map((item, index) => `${index + 1}. [${item.modality}] ${item.value.trim()}`)
    .join('\n');
};

const formatLabeledBlock = (label: string, content: string): string =>
  content.trim().length === 0 ? '' : `${label}:\n${content}`;

const stableStringify = (value: StableJson): string => {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;

  const entries = Object.entries(value).sort(([left], [right]) => left.localeCompare(right));
  return `{${entries
    .map(([key, entryValue]) => `${JSON.stringify(key)}:${stableStringify(entryValue)}`)
    .join(',')}}`;
};

const originalInput = (analysis: AiContextInput): string => {
  const directInput = analysis.input.trim();
  if (directInput.length > 0) return directInput;
  return analysis.analysis.originalInput.trim();
};

const formatActorsAndStakeholders = (analysis: AiContextInput): string => {
  const actors = itemValues(analysis.analysis.actors);
  const stakeholders = itemValues(analysis.analysis.stakeholders);
  const blocks = [
    formatLabeledBlock(
      'Actors',
      actors.length === 0 ? 'No actors identified.' : formatItemList(actors)
    ),
    formatLabeledBlock(
      'Stakeholders',
      stakeholders.length === 0 ? '' : formatItemList(stakeholders)
    ),
  ].filter((block) => block.length > 0);

  return blocks.join('\n\n');
};

const formatClarificationQuestions = (
  questions: readonly EnrichedClarificationQuestion[]
): string =>
  questions
    .map(
      (question, index) =>
        `${index + 1}. [${question.priority}] ${question.question.trim()} ` +
        `(required: ${question.required ? 'yes' : 'no'}, category: ${question.category})`
    )
    .join('\n');

const formatValidationIssues = (issues: readonly ValidationIssue[]): string =>
  issues
    .map(
      (issue, index) =>
        `${index + 1}. [${issue.severity}] ${issue.code} at ${issue.path}: ${issue.message}`
    )
    .join('\n');

const detectLanguage = (
  questions: readonly EnrichedClarificationQuestion[]
): AiContextMetadata['language'] => questions[0]?.language ?? 'unknown';

const countItems = (items: readonly AnalysisItem[]): number => items.length;

const createMetadata = (analysis: AiContextInput): AiContextMetadata => {
  const deterministic = analysis.analysis;
  return {
    schemaVersion: 1,
    contextVersion: 1,
    sourceAnalysisId: deterministic.id,
    analysisStatus: deterministic.status,
    analysisMode: deterministic.mode,
    aggregateConfidence: deterministic.confidence,
    validationStatus: analysis.validationReport.status,
    valid: analysis.valid,
    language: detectLanguage(analysis.clarificationQuestions),
    timestamp: deterministic.updatedAt,
    counts: {
      stakeholders: countItems(deterministic.stakeholders),
      actors: countItems(deterministic.actors),
      functionalRequirements: deterministic.functionalRequirements.length,
      nonFunctionalRequirements: deterministic.nonFunctionalRequirements.length,
      businessRules: countItems(deterministic.businessRules),
      constraints: countItems(deterministic.constraints),
      assumptions: countItems(deterministic.assumptions),
      entities: countItems(deterministic.entities),
      clarificationQuestions: analysis.clarificationQuestions.length,
      validationIssues: analysis.validationReport.issues.length,
    },
  };
};

const createSection = (
  name: ContextSectionName,
  title: string,
  content: string
): AiContextSection => {
  const normalizedContent = content.trim();
  return {
    name,
    title,
    priority: priorityForContextSection(name),
    required: isRequiredContextSection(name),
    content: normalizedContent,
    estimatedTokens: estimateTokens(normalizedContent),
  };
};

const createSections = (
  analysis: AiContextInput,
  metadata: AiContextMetadata
): readonly AiContextSection[] => {
  const deterministic = analysis.analysis;
  const functionalRequirements = formatRequirementList(deterministic.functionalRequirements);
  const nonFunctionalRequirements = formatRequirementList(deterministic.nonFunctionalRequirements);
  const constraints = formatLabeledBlock(
    'Constraints',
    formatItemList(itemValues(deterministic.constraints))
  );
  const assumptions = formatLabeledBlock(
    'Assumptions',
    formatItemList(itemValues(deterministic.assumptions))
  );
  const entities = [
    formatLabeledBlock('Entities', formatItemList(itemValues(deterministic.entities))),
    formatLabeledBlock('Bounded contexts', formatItemList(itemValues(deterministic.boundedContexts))),
    formatLabeledBlock('Domain events', formatItemList(itemValues(deterministic.domainEvents))),
  ]
    .filter((block) => block.length > 0)
    .join('\n\n');
  const notes = [
    formatLabeledBlock('Risks', formatItemList(itemValues(deterministic.risks))),
    formatLabeledBlock('Ambiguities', formatItemList(itemValues(deterministic.ambiguities))),
  ]
    .filter((block) => block.length > 0)
    .join('\n\n');

  return deepFreeze([
    createSection('originalInput', 'User Original Input', originalInput(analysis)),
    createSection('goal', 'Project Goal', deterministic.projectGoal?.value ?? 'Not identified'),
    createSection(
      'functionalRequirements',
      'Functional Requirements',
      functionalRequirements.length === 0
        ? 'No functional requirements identified.'
        : functionalRequirements
    ),
    createSection('actors', 'Actors & Stakeholders', formatActorsAndStakeholders(analysis)),
    createSection(
      'nonFunctionalRequirements',
      'Non-functional Requirements',
      nonFunctionalRequirements
    ),
    createSection(
      'clarificationQuestions',
      'Open Clarification Questions',
      formatClarificationQuestions(analysis.clarificationQuestions)
    ),
    createSection(
      'validationIssues',
      'Validation Issues',
      formatValidationIssues(analysis.validationReport.issues)
    ),
    createSection(
      'constraints',
      'Constraints & Assumptions',
      [constraints, assumptions].filter((block) => block.length > 0).join('\n\n')
    ),
    createSection('entities', 'Entities & Events', entities),
    createSection('businessRules', 'Business Rules', formatItemList(itemValues(deterministic.businessRules))),
    createSection('metadata', 'Metadata', stableStringify(metadata as unknown as StableJson)),
    createSection('notes', 'Full Analysis Notes', notes),
  ]);
};

export const buildAiContext = (
  analysis: AiContextInput,
  options: BuildAiContextOptions = {}
): AiContextBuildResult => {
  validateAiContextInput(analysis);

  const deterministic = analysis.analysis;
  const metadata = createMetadata(analysis);
  const sections = createSections(analysis, metadata);
  const budget = createAiContextTokenBudget(options.maximumTokens);
  const budgetResult = fitAiContextSectionsToTokenBudget(sections, budget);
  const initialContext: AiContext = {
    schemaVersion: 1,
    originalInput: originalInput(analysis),
    deterministic: {
      goal: deterministic.projectGoal?.value ?? null,
      problem: deterministic.problemStatement?.value ?? null,
      actors: itemValues(deterministic.actors),
      stakeholders: itemValues(deterministic.stakeholders),
      functionalRequirements: requirementValues(deterministic.functionalRequirements),
      nonFunctionalRequirements: requirementValues(deterministic.nonFunctionalRequirements),
      businessRules: itemValues(deterministic.businessRules),
      constraints: itemValues(deterministic.constraints),
      assumptions: itemValues(deterministic.assumptions),
      entities: itemValues(deterministic.entities),
    },
    status: deterministic.status,
    clarificationQuestions: analysis.clarificationQuestions.map((question) => ({
      question: question.question.trim(),
      required: question.required,
    })),
    validationIssues: analysis.validationReport.issues.map((issue) => ({
      code: issue.code,
      severity: issue.severity,
      message: issue.message,
    })),
    metadata,
    warnings: budgetResult.warnings,
    sections: budgetResult.sections,
    estimatedTokens: budgetResult.trimReport.usedTokens,
    validation: {
      valid: true,
      issues: [],
      summary: { total: 0, errors: 0, warnings: 0, infos: 0 },
    },
  };
  const validationReport = validateAiContext(initialContext);
  const validationWarnings = validationReport.issues
    .filter((issue) => issue.severity === 'WARNING')
    .map((issue) => issue.message);
  const warnings = [...budgetResult.warnings, ...validationWarnings];
  const context: AiContext = {
    ...initialContext,
    warnings,
    validation: validationReport,
  };
  const report = createAiContextReport(
    context.sections,
    budgetResult.trimReport.removedSections,
    context.estimatedTokens,
    warnings,
    validationReport.summary
  );

  return deepFreeze({
    context,
    sections: context.sections,
    tokenEstimate: context.estimatedTokens,
    warnings,
    validationReport,
    report,
  });
};

export const createAiContextBuilder = (
  options: BuildAiContextOptions = {}
): { build(analysis: AiContextInput, overrides?: BuildAiContextOptions): AiContextBuildResult } => ({
  build: (analysis, overrides = {}) =>
    buildAiContext(analysis, {
      ...options,
      ...overrides,
    }),
});
