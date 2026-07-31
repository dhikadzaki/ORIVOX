import type {
  AnalysisItem,
  ClarificationQuestion,
  ConfirmationState,
  ProvenanceKind,
  ProvenanceSummary,
  RequirementItem,
  RequirementsAiSuggestions,
  RequirementsAnalysis,
  RequirementsAnalysisDraft,
  RequirementsAnalysisStatus,
  RequirementsFinalizationOptions,
  RequirementsSection,
} from './requirements.types.js';
import {
  createRequirementsAnalysisId,
  createStableRequirementId,
  normalizeRequirementValue,
} from './requirements-id.js';
import {
  RequirementsValidationError,
  validateRequirementsAnalysis,
} from './requirements-validator.js';

const SECTION_ORDER: RequirementsSection[] = [
  'scope',
  'projectGoal',
  'problemStatement',
  'stakeholders',
  'actors',
  'functionalRequirements',
  'nonFunctionalRequirements',
  'businessRules',
  'constraints',
  'assumptions',
  'entities',
  'boundedContexts',
  'domainEvents',
  'risks',
  'ambiguities',
  'clarificationQuestions',
];

const AI_SUGGESTION_KEYS = new Set([
  'projectGoal',
  'problemStatement',
  'stakeholders',
  'actors',
  'functionalRequirements',
  'nonFunctionalRequirements',
  'businessRules',
  'constraints',
  'assumptions',
  'entities',
  'boundedContexts',
  'domainEvents',
  'risks',
  'ambiguities',
  'clarificationQuestions',
]);

export { createStableRequirementId, normalizeRequirementValue };

const cloneItem = <T extends AnalysisItem>(item: T): T => structuredClone(item);

const compareItems = (left: AnalysisItem, right: AnalysisItem): number => {
  const leftValue = normalizeRequirementValue(left.value);
  const rightValue = normalizeRequirementValue(right.value);
  if (leftValue !== rightValue) {
    return leftValue < rightValue ? -1 : 1;
  }
  return left.id === right.id ? 0 : left.id < right.id ? -1 : 1;
};

const sortItems = <T extends AnalysisItem>(items: readonly T[]): T[] =>
  items.map(cloneItem).sort(compareItems);

const sortQuestions = (
  questions: readonly ClarificationQuestion[]
): ClarificationQuestion[] => {
  const sectionRanks = new Map(
    SECTION_ORDER.map((section, index) => [section, index])
  );
  return questions.map(cloneItem).sort((left, right) => {
    const requiredComparison = Number(right.required) - Number(left.required);
    const sectionComparison =
      (sectionRanks.get(left.section) ?? SECTION_ORDER.length) -
      (sectionRanks.get(right.section) ?? SECTION_ORDER.length);
    return requiredComparison || sectionComparison || compareItems(left, right);
  });
};

const hasConfirmed = (items: readonly AnalysisItem[]): boolean =>
  items.some(
    (item) =>
      item.provenance.confirmation === 'CONFIRMED' &&
      item.provenance.kind !== 'AI_SUGGESTION'
  );

const isConfirmed = (item: AnalysisItem | null): boolean =>
  item !== null &&
  item.provenance.confirmation === 'CONFIRMED' &&
  item.provenance.kind !== 'AI_SUGGESTION';

const makeQuestion = (
  value: string,
  section: RequirementsSection,
  required: boolean,
  identitySuffix = ''
): ClarificationQuestion => ({
  id: createStableRequirementId(
    'question',
    `${section}:${required}:${identitySuffix}:${value}`
  ),
  value,
  confidence: 1,
  provenance: {
    kind: 'DETERMINISTIC_INFERENCE',
    confirmation: 'UNCONFIRMED',
    evidence: [],
  },
  required,
  section,
});

const addQuestionUnlessAddressed = (
  questions: ClarificationQuestion[],
  question: ClarificationQuestion
): void => {
  if (
    !questions.some(
      (existing) =>
        existing.section === question.section &&
        existing.required === question.required
    )
  ) {
    questions.push(question);
  }
};

const deriveQuestions = (
  draft: RequirementsAnalysisDraft,
  projectGoal: AnalysisItem | null,
  problemStatement: AnalysisItem | null,
  questions: ClarificationQuestion[]
): ClarificationQuestion[] => {
  if (draft.scopeEvaluation.classification === 'UNSUPPORTED') {
    return [];
  }
  if (draft.scopeEvaluation.classification === 'NEEDS_CLARIFICATION') {
    addQuestionUnlessAddressed(
      questions,
      makeQuestion(
        'Is this request asking for software architecture or system design work?',
        'scope',
        true
      )
    );
  }
  if (!isConfirmed(projectGoal)) {
    addQuestionUnlessAddressed(
      questions,
      makeQuestion('What is the primary project goal?', 'projectGoal', true)
    );
  }
  if (!hasConfirmed(draft.stakeholders ?? []) && !hasConfirmed(draft.actors ?? [])) {
    addQuestionUnlessAddressed(
      questions,
      makeQuestion(
        'Who are the primary stakeholders or actors?',
        'stakeholders',
        true
      )
    );
  }
  if (!hasConfirmed(draft.functionalRequirements ?? [])) {
    addQuestionUnlessAddressed(
      questions,
      makeQuestion(
        'Which capabilities must the system provide?',
        'functionalRequirements',
        true
      )
    );
  }
  for (const ambiguity of draft.ambiguities ?? []) {
    if (
      ambiguity.provenance.kind !== 'AI_SUGGESTION' &&
      ambiguity.provenance.confirmation === 'CONFIRMED'
    ) {
      questions.push(
        makeQuestion(
          'What information resolves the identified ambiguity?',
          'ambiguities',
          true,
          ambiguity.id
        )
      );
    }
  }
  if (!isConfirmed(problemStatement)) {
    addQuestionUnlessAddressed(
      questions,
      makeQuestion(
        'What problem or current limitation should the project address?',
        'problemStatement',
        false
      )
    );
  }
  if (!hasConfirmed(draft.nonFunctionalRequirements ?? [])) {
    addQuestionUnlessAddressed(
      questions,
      makeQuestion(
        'Which measurable quality attributes matter most?',
        'nonFunctionalRequirements',
        false
      )
    );
  }
  if (!hasConfirmed(draft.constraints ?? [])) {
    addQuestionUnlessAddressed(
      questions,
      makeQuestion(
        'Are there technology, budget, schedule, or compliance constraints?',
        'constraints',
        false
      )
    );
  }
  const byId = new Map<string, ClarificationQuestion>();
  for (const question of questions) {
    byId.set(question.id, question);
  }
  return [...byId.values()];
};

const collectItems = (analysis: {
  projectGoal: AnalysisItem | null;
  problemStatement: AnalysisItem | null;
  stakeholders: AnalysisItem[];
  actors: AnalysisItem[];
  functionalRequirements: RequirementItem[];
  nonFunctionalRequirements: RequirementItem[];
  businessRules: AnalysisItem[];
  constraints: AnalysisItem[];
  assumptions: AnalysisItem[];
  entities: AnalysisItem[];
  boundedContexts: AnalysisItem[];
  domainEvents: AnalysisItem[];
  risks: AnalysisItem[];
  ambiguities: AnalysisItem[];
  clarificationQuestions: ClarificationQuestion[];
}): AnalysisItem[] => [
  ...(analysis.projectGoal === null ? [] : [analysis.projectGoal]),
  ...(analysis.problemStatement === null ? [] : [analysis.problemStatement]),
  ...analysis.stakeholders,
  ...analysis.actors,
  ...analysis.functionalRequirements,
  ...analysis.nonFunctionalRequirements,
  ...analysis.businessRules,
  ...analysis.constraints,
  ...analysis.assumptions,
  ...analysis.entities,
  ...analysis.boundedContexts,
  ...analysis.domainEvents,
  ...analysis.risks,
  ...analysis.ambiguities,
  ...analysis.clarificationQuestions,
];

const summarizeProvenance = (items: readonly AnalysisItem[]): ProvenanceSummary => {
  const byKind: Record<ProvenanceKind, number> = {
    USER_EXPLICIT: 0,
    DETERMINISTIC_INFERENCE: 0,
    AI_SUGGESTION: 0,
  };
  const byConfirmation: Record<ConfirmationState, number> = {
    CONFIRMED: 0,
    UNCONFIRMED: 0,
  };
  for (const item of items) {
    byKind[item.provenance.kind] += 1;
    byConfirmation[item.provenance.confirmation] += 1;
  }
  return { byKind, byConfirmation };
};

const deriveStatus = (
  draft: RequirementsAnalysisDraft,
  questions: readonly ClarificationQuestion[]
): RequirementsAnalysisStatus => {
  if (draft.scopeEvaluation.classification === 'UNSUPPORTED') {
    return 'OUT_OF_SCOPE';
  }
  const actionableQuestions = questions.filter(
    (question) => question.provenance.kind !== 'AI_SUGGESTION'
  );
  if (actionableQuestions.some((question) => question.required)) {
    return 'NEEDS_CLARIFICATION';
  }
  if (actionableQuestions.length > 0) {
    return 'PARTIAL';
  }
  return 'COMPLETE';
};

const roundConfidence = (value: number): number =>
  Math.round(Math.max(0, Math.min(1, value)) * 1_000) / 1_000;

const deriveConfidence = (
  draft: RequirementsAnalysisDraft,
  projectGoal: AnalysisItem | null,
  problemStatement: AnalysisItem | null,
  status: RequirementsAnalysisStatus,
  facts: readonly AnalysisItem[]
): number => {
  const scopeConfidence =
    draft.scopeEvaluation.confidence === 'high'
      ? 0.9
      : draft.scopeEvaluation.confidence === 'medium'
        ? 0.7
        : 0.4;
  if (status === 'OUT_OF_SCOPE') {
    return scopeConfidence;
  }
  const confirmedFacts = facts.filter(
    (item) =>
      item.provenance.confirmation === 'CONFIRMED' &&
      item.provenance.kind !== 'AI_SUGGESTION'
  );
  if (confirmedFacts.length === 0) {
    return 0;
  }
  const meanItemConfidence =
    confirmedFacts.reduce((total, item) => total + item.confidence, 0) /
    confirmedFacts.length;
  const coverage =
    [
      isConfirmed(projectGoal),
      isConfirmed(problemStatement),
      hasConfirmed(draft.stakeholders ?? []) || hasConfirmed(draft.actors ?? []),
      hasConfirmed(draft.functionalRequirements ?? []),
      hasConfirmed(draft.nonFunctionalRequirements ?? []),
    ].filter(Boolean).length / 5;
  const confidence = Math.min(
    scopeConfidence,
    meanItemConfidence * (0.4 + 0.6 * coverage)
  );
  return roundConfidence(
    status === 'NEEDS_CLARIFICATION' ? Math.min(confidence, 0.49) : confidence
  );
};

export const finalizeRequirementsAnalysis = (
  draft: RequirementsAnalysisDraft,
  options: RequirementsFinalizationOptions = {}
): RequirementsAnalysis => {
  const timestamp = options.now ?? draft.updatedAt ?? new Date().toISOString();
  const projectGoal = draft.projectGoal === undefined
    ? null
    : draft.projectGoal === null
      ? null
      : cloneItem(draft.projectGoal);
  const problemStatement = draft.problemStatement === undefined
    ? null
    : draft.problemStatement === null
      ? null
      : cloneItem(draft.problemStatement);
  const stakeholders = sortItems(draft.stakeholders ?? []);
  const actors = sortItems(draft.actors ?? []);
  const functionalRequirements = sortItems(draft.functionalRequirements ?? []);
  const nonFunctionalRequirements = sortItems(
    draft.nonFunctionalRequirements ?? []
  );
  const businessRules = sortItems(draft.businessRules ?? []);
  const constraints = sortItems(draft.constraints ?? []);
  const assumptions = sortItems(draft.assumptions ?? []);
  const entities = sortItems(draft.entities ?? []);
  const boundedContexts = sortItems(draft.boundedContexts ?? []);
  const domainEvents = sortItems(draft.domainEvents ?? []);
  const risks = sortItems(draft.risks ?? []);
  const ambiguities = sortItems(draft.ambiguities ?? []);
  const questionDraft: RequirementsAnalysisDraft = {
    ...draft,
    stakeholders,
    actors,
    functionalRequirements,
    nonFunctionalRequirements,
    constraints,
    ambiguities,
  };
  const clarificationQuestions = sortQuestions(
    deriveQuestions(
      questionDraft,
      projectGoal,
      problemStatement,
      (draft.clarificationQuestions ?? []).map(cloneItem)
    )
  );
  const status = deriveStatus(draft, clarificationQuestions);
  const aggregateParts = {
    projectGoal,
    problemStatement,
    stakeholders,
    actors,
    functionalRequirements,
    nonFunctionalRequirements,
    businessRules,
    constraints,
    assumptions,
    entities,
    boundedContexts,
    domainEvents,
    risks,
    ambiguities,
    clarificationQuestions,
  };
  const allItems = collectItems(aggregateParts);
  const nonQuestionFacts = allItems.filter(
    (item) =>
      !clarificationQuestions.some((question) => question.id === item.id) &&
      !ambiguities.some((ambiguity) => ambiguity.id === item.id)
  );
  const analysisContent = {
    schemaVersion: 1 as const,
    originalInput: draft.originalInput,
    ...aggregateParts,
    scopeEvaluation: structuredClone(draft.scopeEvaluation),
    status,
    confidence: deriveConfidence(
      draft,
      projectGoal,
      problemStatement,
      status,
      nonQuestionFacts
    ),
    mode: options.mode ?? draft.mode ?? 'DETERMINISTIC',
    provenanceSummary: summarizeProvenance(allItems),
    createdAt: draft.createdAt ?? timestamp,
    updatedAt: timestamp,
  };
  const analysis: RequirementsAnalysis = {
    id: createRequirementsAnalysisId(analysisContent),
    ...analysisContent,
  };
  return validateRequirementsAnalysis(analysis);
};

export const createRequirementsAnalysis = finalizeRequirementsAnalysis;

const suggestionItems = (
  suggestions: RequirementsAiSuggestions
): AnalysisItem[] => [
  ...(suggestions.projectGoal == null ? [] : [suggestions.projectGoal]),
  ...(suggestions.problemStatement == null
    ? []
    : [suggestions.problemStatement]),
  ...(suggestions.stakeholders ?? []),
  ...(suggestions.actors ?? []),
  ...(suggestions.functionalRequirements ?? []),
  ...(suggestions.nonFunctionalRequirements ?? []),
  ...(suggestions.businessRules ?? []),
  ...(suggestions.constraints ?? []),
  ...(suggestions.assumptions ?? []),
  ...(suggestions.entities ?? []),
  ...(suggestions.boundedContexts ?? []),
  ...(suggestions.domainEvents ?? []),
  ...(suggestions.risks ?? []),
  ...(suggestions.ambiguities ?? []),
  ...(suggestions.clarificationQuestions ?? []),
];

const mergeItems = <T extends AnalysisItem>(
  base: readonly T[],
  additions: readonly T[]
): T[] => {
  const result = base.map(cloneItem);
  const values = new Set(result.map((item) => normalizeRequirementValue(item.value)));
  for (const item of additions) {
    const normalized = normalizeRequirementValue(item.value);
    if (!values.has(normalized)) {
      values.add(normalized);
      result.push(cloneItem(item));
    }
  }
  return result;
};

export const mergeValidatedAiSuggestions = (
  base: RequirementsAnalysis,
  suggestions: RequirementsAiSuggestions,
  options: Pick<RequirementsFinalizationOptions, 'now'> = {}
): RequirementsAnalysis => {
  const validatedBase = validateRequirementsAnalysis(base);
  for (const key of Object.keys(suggestions)) {
    if (!AI_SUGGESTION_KEYS.has(key)) {
      throw new RequirementsValidationError('unknown field', `$.${key}`);
    }
  }
  const suppliedItems = suggestionItems(suggestions);
  for (const [index, item] of suppliedItems.entries()) {
    if (
      typeof item !== 'object' ||
      item === null ||
      item.provenance?.kind !== 'AI_SUGGESTION' ||
      item.provenance.confirmation !== 'UNCONFIRMED'
    ) {
      throw new RequirementsValidationError(
        'AI suggestions must use AI_SUGGESTION provenance and remain UNCONFIRMED',
        `$.suggestions[${index}]`
      );
    }
  }
  const suggestedActorIds = new Set(
    (suggestions.actors ?? []).map((item) => item.id)
  );
  const suggestedEntityIds = new Set(
    (suggestions.entities ?? []).map((item) => item.id)
  );
  const validatedSuggestions = finalizeRequirementsAnalysis(
    {
      ...suggestions,
      actors: [
        ...(suggestions.actors ?? []),
        ...validatedBase.actors.filter(
          (actor) => !suggestedActorIds.has(actor.id)
        ),
      ],
      entities: [
        ...(suggestions.entities ?? []),
        ...validatedBase.entities.filter(
          (entity) => !suggestedEntityIds.has(entity.id)
        ),
      ],
      originalInput: validatedBase.originalInput,
      scopeEvaluation: validatedBase.scopeEvaluation,
      mode: 'AI_ENRICHED',
      createdAt: validatedBase.createdAt,
    },
    { now: options.now ?? validatedBase.updatedAt, mode: 'AI_ENRICHED' }
  );
  const aiOnly = <T extends AnalysisItem>(items: readonly T[]): T[] =>
    items.filter((item) => item.provenance.kind === 'AI_SUGGESTION');
  const mergedDraft: RequirementsAnalysisDraft = {
    ...validatedBase,
    projectGoal:
      validatedBase.projectGoal ??
      (validatedSuggestions.projectGoal?.provenance.kind === 'AI_SUGGESTION'
        ? validatedSuggestions.projectGoal
        : null),
    problemStatement:
      validatedBase.problemStatement ??
      (validatedSuggestions.problemStatement?.provenance.kind === 'AI_SUGGESTION'
        ? validatedSuggestions.problemStatement
        : null),
    stakeholders: mergeItems(
      validatedBase.stakeholders,
      aiOnly(validatedSuggestions.stakeholders)
    ),
    actors: mergeItems(validatedBase.actors, aiOnly(validatedSuggestions.actors)),
    functionalRequirements: mergeItems(
      validatedBase.functionalRequirements,
      aiOnly(validatedSuggestions.functionalRequirements)
    ),
    nonFunctionalRequirements: mergeItems(
      validatedBase.nonFunctionalRequirements,
      aiOnly(validatedSuggestions.nonFunctionalRequirements)
    ),
    businessRules: mergeItems(
      validatedBase.businessRules,
      aiOnly(validatedSuggestions.businessRules)
    ),
    constraints: mergeItems(
      validatedBase.constraints,
      aiOnly(validatedSuggestions.constraints)
    ),
    assumptions: mergeItems(
      validatedBase.assumptions,
      aiOnly(validatedSuggestions.assumptions)
    ),
    entities: mergeItems(
      validatedBase.entities,
      aiOnly(validatedSuggestions.entities)
    ),
    boundedContexts: mergeItems(
      validatedBase.boundedContexts,
      aiOnly(validatedSuggestions.boundedContexts)
    ),
    domainEvents: mergeItems(
      validatedBase.domainEvents,
      aiOnly(validatedSuggestions.domainEvents)
    ),
    risks: mergeItems(validatedBase.risks, aiOnly(validatedSuggestions.risks)),
    ambiguities: mergeItems(
      validatedBase.ambiguities,
      aiOnly(validatedSuggestions.ambiguities)
    ),
    clarificationQuestions: mergeItems(
      validatedBase.clarificationQuestions,
      aiOnly(validatedSuggestions.clarificationQuestions)
    ),
    createdAt: validatedBase.createdAt,
  };
  const includedAiItems = suggestionItems(mergedDraft).filter(
    (item) => item.provenance.kind === 'AI_SUGGESTION'
  );
  return finalizeRequirementsAnalysis(mergedDraft, {
    now: options.now ?? validatedBase.updatedAt,
    mode: includedAiItems.length > 0 ? 'AI_ENRICHED' : validatedBase.mode,
  });
};
