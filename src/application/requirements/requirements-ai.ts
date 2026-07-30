import {
  createStableRequirementId,
  type AnalysisItem,
  type ClarificationQuestion,
  type RequirementItem,
  type RequirementModality,
  type RequirementsAiSuggestions,
  type RequirementsAnalysis,
  type RequirementsSection,
} from '../../core/requirements/index.js';
import {
  ProviderError,
  safeProviderIdentifier,
  type ReasoningProvider,
  type ReasoningRequest,
  type ReasoningResponse,
} from '../../core/reasoning/engine.js';

const MAX_RESPONSE_BYTES = 64 * 1024;
const MAX_CANDIDATE_LENGTH = 1_000;
const MAX_CANDIDATES_PER_SECTION = 25;
const FORBIDDEN_CONTROL_CHARACTERS = /[\u0000-\u001F\u007F]/u;

const ARRAY_KEYS = [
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
] as const;

const CANDIDATE_KEYS = new Set([
  'projectGoal',
  'problemStatement',
  ...ARRAY_KEYS,
  'clarificationQuestions',
]);

const REQUIREMENTS_SECTIONS = new Set<RequirementsSection>([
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
]);

const REQUIREMENTS_TASK = [
  'Analyze the supplied software requirements.',
  'Return exactly one JSON object and no other text or markdown fences.',
  'Use only these optional keys: projectGoal, problemStatement, stakeholders, actors, functionalRequirements, nonFunctionalRequirements, businessRules, constraints, assumptions, entities, boundedContexts, domainEvents, risks, ambiguities, clarificationQuestions.',
  'projectGoal and problemStatement must be a string or null.',
  'All other sections except clarificationQuestions must be arrays of strings.',
  'clarificationQuestions must be an array of objects with exactly value, required, and section.',
  'Do not return IDs, status, confidence, provenance, evidence, references, provider metadata, or model metadata.',
].join('\n');

export interface RequirementsDeterministicSummary {
  status: RequirementsAnalysis['status'];
  scopeClassification: RequirementsAnalysis['scopeEvaluation']['classification'];
  confirmedProjectGoal: boolean;
  confirmedProblemStatement: boolean;
  counts: Readonly<Record<(typeof ARRAY_KEYS)[number], number>>;
  questionSections: RequirementsSection[];
}

export interface RequirementsAiQuestionCandidate {
  value: string;
  required: boolean;
  section: RequirementsSection;
}

export interface RequirementsAiCandidate {
  projectGoal?: string | null;
  problemStatement?: string | null;
  stakeholders?: string[];
  actors?: string[];
  functionalRequirements?: string[];
  nonFunctionalRequirements?: string[];
  businessRules?: string[];
  constraints?: string[];
  assumptions?: string[];
  entities?: string[];
  boundedContexts?: string[];
  domainEvents?: string[];
  risks?: string[];
  ambiguities?: string[];
  clarificationQuestions?: RequirementsAiQuestionCandidate[];
}

const isConfirmed = (item: AnalysisItem | null): boolean =>
  item !== null &&
  item.provenance.confirmation === 'CONFIRMED' &&
  item.provenance.kind !== 'AI_SUGGESTION';

const countConfirmed = (items: readonly AnalysisItem[]): number =>
  items.filter(isConfirmed).length;

export const summarizeDeterministicRequirements = (
  analysis: RequirementsAnalysis
): RequirementsDeterministicSummary => ({
  status: analysis.status,
  scopeClassification: analysis.scopeEvaluation.classification,
  confirmedProjectGoal: isConfirmed(analysis.projectGoal),
  confirmedProblemStatement: isConfirmed(analysis.problemStatement),
  counts: {
    stakeholders: countConfirmed(analysis.stakeholders),
    actors: countConfirmed(analysis.actors),
    functionalRequirements: countConfirmed(analysis.functionalRequirements),
    nonFunctionalRequirements: countConfirmed(
      analysis.nonFunctionalRequirements
    ),
    businessRules: countConfirmed(analysis.businessRules),
    constraints: countConfirmed(analysis.constraints),
    assumptions: countConfirmed(analysis.assumptions),
    entities: countConfirmed(analysis.entities),
    boundedContexts: countConfirmed(analysis.boundedContexts),
    domainEvents: countConfirmed(analysis.domainEvents),
    risks: countConfirmed(analysis.risks),
    ambiguities: countConfirmed(analysis.ambiguities),
  },
  questionSections: [
    ...new Set(
      analysis.clarificationQuestions.map((question) => question.section)
    ),
  ].slice(0, REQUIREMENTS_SECTIONS.size),
});

export const buildRequirementsAiRequest = (
  originalInput: string,
  deterministicAnalysis: RequirementsAnalysis,
  signal?: AbortSignal
): ReasoningRequest => ({
  task: REQUIREMENTS_TASK,
  context: JSON.stringify({
    originalInput,
    deterministicSummary: summarizeDeterministicRequirements(
      deterministicAnalysis
    ),
  }),
  ...(signal === undefined ? {} : { signal }),
});

const invalidResponse = (provider: string): ProviderError =>
  new ProviderError({
    code: 'INVALID_RESPONSE',
    provider,
    message: 'The requirements candidate response is invalid.',
    retryable: false,
  });

const expectPlainRecord = (
  value: unknown,
  provider: string
): Record<string, unknown> => {
  if (
    typeof value !== 'object' ||
    value === null ||
    Array.isArray(value) ||
    Object.getPrototypeOf(value) !== Object.prototype
  ) {
    throw invalidResponse(provider);
  }
  return value as Record<string, unknown>;
};

const expectCandidateString = (value: unknown, provider: string): string => {
  if (
    typeof value !== 'string' ||
    value.length === 0 ||
    value.length > MAX_CANDIDATE_LENGTH ||
    value.trim() !== value ||
    FORBIDDEN_CONTROL_CHARACTERS.test(value)
  ) {
    throw invalidResponse(provider);
  }
  return value;
};

const normalizedCandidate = (value: string): string =>
  value.normalize('NFKC').replace(/\s+/gu, ' ').toLocaleLowerCase('en-US');

const expectStringArray = (value: unknown, provider: string): string[] => {
  if (!Array.isArray(value) || value.length > MAX_CANDIDATES_PER_SECTION) {
    throw invalidResponse(provider);
  }
  const result = value.map((entry) => expectCandidateString(entry, provider));
  if (new Set(result.map(normalizedCandidate)).size !== result.length) {
    throw invalidResponse(provider);
  }
  return result;
};

const parseQuestionCandidates = (
  value: unknown,
  provider: string
): RequirementsAiQuestionCandidate[] => {
  if (!Array.isArray(value) || value.length > MAX_CANDIDATES_PER_SECTION) {
    throw invalidResponse(provider);
  }
  const questions = value.map((entry) => {
    const question = expectPlainRecord(entry, provider);
    const keys = Object.keys(question);
    if (
      keys.length !== 3 ||
      !Object.hasOwn(question, 'value') ||
      !Object.hasOwn(question, 'required') ||
      !Object.hasOwn(question, 'section') ||
      typeof question.required !== 'boolean' ||
      typeof question.section !== 'string' ||
      !REQUIREMENTS_SECTIONS.has(question.section as RequirementsSection)
    ) {
      throw invalidResponse(provider);
    }
    return {
      value: expectCandidateString(question.value, provider),
      required: question.required,
      section: question.section as RequirementsSection,
    };
  });
  const identities = questions.map(
    (question) =>
      `${question.section}:${question.required}:${normalizedCandidate(question.value)}`
  );
  if (new Set(identities).size !== identities.length) {
    throw invalidResponse(provider);
  }
  return questions;
};

export const parseRequirementsAiCandidate = (
  result: string,
  provider = 'unknown'
): RequirementsAiCandidate => {
  if (
    typeof result !== 'string' ||
    new TextEncoder().encode(result).byteLength > MAX_RESPONSE_BYTES
  ) {
    throw invalidResponse(provider);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(result) as unknown;
  } catch {
    throw invalidResponse(provider);
  }
  const record = expectPlainRecord(parsed, provider);
  for (const key of Object.keys(record)) {
    if (!CANDIDATE_KEYS.has(key)) {
      throw invalidResponse(provider);
    }
  }

  const candidate: RequirementsAiCandidate = {};
  for (const key of ['projectGoal', 'problemStatement'] as const) {
    if (Object.hasOwn(record, key)) {
      const value = record[key];
      candidate[key] =
        value === null ? null : expectCandidateString(value, provider);
    }
  }
  for (const key of ARRAY_KEYS) {
    if (Object.hasOwn(record, key)) {
      candidate[key] = expectStringArray(record[key], provider);
    }
  }
  if (Object.hasOwn(record, 'clarificationQuestions')) {
    candidate.clarificationQuestions = parseQuestionCandidates(
      record.clarificationQuestions,
      provider
    );
  }
  return candidate;
};

const safeModel = (model: string | undefined): string | undefined =>
  model !== undefined &&
  model.length <= 256 &&
  model.trim() === model &&
  !FORBIDDEN_CONTROL_CHARACTERS.test(model)
    ? model
    : undefined;

const aiItem = (
  namespace: string,
  value: string,
  provider: string,
  model?: string
): AnalysisItem => ({
  id: createStableRequirementId(namespace, value),
  value,
  confidence: 0.55,
  provenance: {
    kind: 'AI_SUGGESTION',
    confirmation: 'UNCONFIRMED',
    evidence: [],
    provider: safeProviderIdentifier(provider),
    ...(safeModel(model) === undefined ? {} : { model: safeModel(model) }),
  },
});

const detectModality = (value: string): RequirementModality => {
  if (/\b(?:must|shall)\b/iu.test(value)) return 'MUST';
  if (/\bshould\b/iu.test(value)) return 'SHOULD';
  if (/\bmay\b/iu.test(value)) return 'MAY';
  return 'UNSPECIFIED';
};

const aiRequirement = (
  namespace: string,
  value: string,
  provider: string,
  model?: string
): RequirementItem => ({
  ...aiItem(namespace, value, provider, model),
  modality: detectModality(value),
  actorRefs: [],
  entityRefs: [],
});

const aiQuestion = (
  candidate: RequirementsAiQuestionCandidate,
  provider: string,
  model?: string
): ClarificationQuestion => ({
  ...aiItem(
    'ai-question',
    `${candidate.section}:${candidate.required}:${candidate.value}`,
    provider,
    model
  ),
  required: candidate.required,
  section: candidate.section,
});

export const convertRequirementsAiCandidate = (
  candidate: RequirementsAiCandidate,
  provider = 'unknown',
  model?: string
): RequirementsAiSuggestions => ({
  ...(candidate.projectGoal === undefined
    ? {}
    : {
        projectGoal:
          candidate.projectGoal === null
            ? null
            : aiItem('ai-project-goal', candidate.projectGoal, provider, model),
      }),
  ...(candidate.problemStatement === undefined
    ? {}
    : {
        problemStatement:
          candidate.problemStatement === null
            ? null
            : aiItem(
                'ai-problem-statement',
                candidate.problemStatement,
                provider,
                model
              ),
      }),
  ...(candidate.stakeholders === undefined
    ? {}
    : {
        stakeholders: candidate.stakeholders.map((value) =>
          aiItem('ai-stakeholder', value, provider, model)
        ),
      }),
  ...(candidate.actors === undefined
    ? {}
    : {
        actors: candidate.actors.map((value) =>
          aiItem('ai-actor', value, provider, model)
        ),
      }),
  ...(candidate.functionalRequirements === undefined
    ? {}
    : {
        functionalRequirements: candidate.functionalRequirements.map((value) =>
          aiRequirement('ai-functional-requirement', value, provider, model)
        ),
      }),
  ...(candidate.nonFunctionalRequirements === undefined
    ? {}
    : {
        nonFunctionalRequirements: candidate.nonFunctionalRequirements.map(
          (value) =>
            aiRequirement(
              'ai-non-functional-requirement',
              value,
              provider,
              model
            )
        ),
      }),
  ...(candidate.businessRules === undefined
    ? {}
    : {
        businessRules: candidate.businessRules.map((value) =>
          aiItem('ai-business-rule', value, provider, model)
        ),
      }),
  ...(candidate.constraints === undefined
    ? {}
    : {
        constraints: candidate.constraints.map((value) =>
          aiItem('ai-constraint', value, provider, model)
        ),
      }),
  ...(candidate.assumptions === undefined
    ? {}
    : {
        assumptions: candidate.assumptions.map((value) =>
          aiItem('ai-assumption', value, provider, model)
        ),
      }),
  ...(candidate.entities === undefined
    ? {}
    : {
        entities: candidate.entities.map((value) =>
          aiItem('ai-entity', value, provider, model)
        ),
      }),
  ...(candidate.boundedContexts === undefined
    ? {}
    : {
        boundedContexts: candidate.boundedContexts.map((value) =>
          aiItem('ai-bounded-context', value, provider, model)
        ),
      }),
  ...(candidate.domainEvents === undefined
    ? {}
    : {
        domainEvents: candidate.domainEvents.map((value) =>
          aiItem('ai-domain-event', value, provider, model)
        ),
      }),
  ...(candidate.risks === undefined
    ? {}
    : {
        risks: candidate.risks.map((value) =>
          aiItem('ai-risk', value, provider, model)
        ),
      }),
  ...(candidate.ambiguities === undefined
    ? {}
    : {
        ambiguities: candidate.ambiguities.map((value) =>
          aiItem('ai-ambiguity', value, provider, model)
        ),
      }),
  ...(candidate.clarificationQuestions === undefined
    ? {}
    : {
        clarificationQuestions: candidate.clarificationQuestions.map((question) =>
          aiQuestion(question, provider, model)
        ),
      }),
});

export const parseRequirementsAiSuggestions = (
  result: string,
  provider = 'unknown',
  model?: string
): RequirementsAiSuggestions =>
  convertRequirementsAiCandidate(
    parseRequirementsAiCandidate(result, provider),
    provider,
    model
  );

export const createRequirementsAiProvider = (
  provider: ReasoningProvider,
  validateSuggestions?: (suggestions: RequirementsAiSuggestions) => void
): ReasoningProvider => {
  const analyze = async (
    request: ReasoningRequest
  ): Promise<ReasoningResponse> => {
    const response = await provider.analyze(request);
    const candidate = parseRequirementsAiCandidate(response.result, provider.name);
    validateSuggestions?.(
      convertRequirementsAiCandidate(candidate, provider.name, provider.model)
    );
    return {
      result: response.result.trim(),
      provider: safeProviderIdentifier(provider.name),
      meta: {},
    };
  };
  return {
    name: provider.name,
    ...(provider.model === undefined ? {} : { model: provider.model }),
    isAvailable: () => provider.isAvailable(),
    ...(provider.healthCheck === undefined
      ? {}
      : { healthCheck: () => provider.healthCheck?.() as ReturnType<NonNullable<ReasoningProvider['healthCheck']>> }),
    ...(provider.testConnection === undefined
      ? {}
      : { testConnection: () => provider.testConnection?.() as ReturnType<NonNullable<ReasoningProvider['testConnection']>> }),
    analyze,
  };
};
