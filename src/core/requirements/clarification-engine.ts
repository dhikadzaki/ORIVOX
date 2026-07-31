import type { ClarificationConfig, ClarificationContext, ClarificationPriority, EnrichedClarificationQuestion } from './clarification.types.js';
import { DEFAULT_CLARIFICATION_CONFIG, PRIORITY_ORDER } from './clarification.types.js';
import { createStableRequirementId } from './requirements-analysis.js';
import type { RequirementsAnalysis } from './requirements.types.js';

// ─── Language Detection ───────────────────────────────

const ID_PATTERN = /\b(?:tujuan|masalah|aktor|pengguna|pelanggan|admin|kebutuhan|kendala|asumsi|entitas|risiko|harus|dapat|bisa|untuk|yang|dengan|pada|dari|oleh|bagi|aplikasi|sistem|data|fungsi|modul|halaman|menu|laporan|notifikasi|pembayaran|pesanan|produk|pengiriman|absensi|inventaris|gudang|penjualan|pembelian)\b/iu;

const detectLanguage = (text: string): 'en' | 'id' => {
  if (ID_PATTERN.test(text)) return 'id';
  return 'en';
};

// ─── Context Builder ──────────────────────────────────

export const buildClarificationContext = (
  analysis: RequirementsAnalysis
): ClarificationContext => {
  const originalInput = analysis.originalInput;
  const lang = detectLanguage(originalInput);
  const hasNonEmpty = (items: ReadonlyArray<{ value: string; provenance: { kind: string } }>): boolean =>
    items.some((i) => i.provenance.kind !== 'AI_SUGGESTION' && i.value.trim().length > 0);

  return {
    hasGoal: analysis.projectGoal !== null && analysis.projectGoal.provenance.kind !== 'AI_SUGGESTION',
    hasProblemStatement: analysis.problemStatement !== null && analysis.problemStatement.provenance.kind !== 'AI_SUGGESTION',
    hasActors: hasNonEmpty(analysis.actors),
    hasStakeholders: hasNonEmpty(analysis.stakeholders),
    hasFunctionalRequirements: hasNonEmpty(analysis.functionalRequirements),
    hasNonFunctionalRequirements: hasNonEmpty(analysis.nonFunctionalRequirements),
    hasConstraints: hasNonEmpty(analysis.constraints),
    hasAssumptions: hasNonEmpty(analysis.assumptions),
    hasEntities: hasNonEmpty(analysis.entities),
    hasBoundedContexts: hasNonEmpty(analysis.boundedContexts),
    hasDomainEvents: hasNonEmpty(analysis.domainEvents),
    hasRisks: hasNonEmpty(analysis.risks),
    hasBusinessRules: hasNonEmpty(analysis.businessRules),
    hasAmbiguities: hasNonEmpty(analysis.ambiguities),
    goalValue: analysis.projectGoal?.value ?? null,
    functionalCount: analysis.functionalRequirements.length,
    nfrCount: analysis.nonFunctionalRequirements.length,
    actorValues: analysis.actors.map((a) => a.value),
    constraintValues: analysis.constraints.map((c) => c.value),
    requirementValues: [
      ...analysis.functionalRequirements.map((r) => r.value),
      ...analysis.nonFunctionalRequirements.map((r) => r.value),
    ],
    entityValues: analysis.entities.map((e) => e.value),
    hasModalityDetected: [...analysis.functionalRequirements, ...analysis.nonFunctionalRequirements]
      .some((r) => r.modality !== 'UNSPECIFIED'),
    language: lang,
    scopeClassification: analysis.scopeEvaluation.classification,
    unsupported: analysis.scopeEvaluation.classification === 'UNSUPPORTED',
  };
};

// ─── Question Factory ────────────────────────────────

const Q = (
  ctx: ClarificationContext,
  questionEn: string,
  questionId: string,
  category: EnrichedClarificationQuestion['category'],
  reason: EnrichedClarificationQuestion['reason'],
  priority: ClarificationPriority,
  required: boolean,
  group: EnrichedClarificationQuestion['group'],
  expectedAnswerType: EnrichedClarificationQuestion['expectedAnswerType'],
  relatedIds: string[] = [],
  options?: string[]
): EnrichedClarificationQuestion => {
  const lang = ctx.language;
  return {
    id: createStableRequirementId(questionId, questionEn),
    question: lang === 'id' ? questionId : questionEn,
    category,
    reason,
    priority,
    status: 'open',
    required,
    confidence: priority === 'CRITICAL' ? 1.0 : 0.9,
    provenance: { kind: 'DETERMINISTIC_INFERENCE', ruleId: questionId, sourceIds: relatedIds },
    group,
    relatedRequirementIds: relatedIds,
    relatedEntityIds: [],
    expectedAnswerType,
    ...(options && options.length > 0 ? { suggestedOptions: options } : {}),
    language: lang,
  };
};

// ─── Indonesian question mapping ─────────────────────

// ─── Rules ────────────────────────────────────────────

type Rule = (ctx: ClarificationContext) => EnrichedClarificationQuestion[];

const goalMissing: Rule = (ctx) => {
  if (ctx.unsupported) return [];
  if (ctx.hasGoal) return [];
  return [Q(ctx, 'What is the primary project goal?', 'goal-missing', 'project_goal', 'MISSING_REQUIRED_INFORMATION', 'CRITICAL', true, 'project_foundation', 'free_text')];
};

const problemMissing: Rule = (ctx) => {
  if (ctx.unsupported) return [];
  if (ctx.hasProblemStatement) return [];
  return [Q(ctx, 'What problem or limitation should the project address?', 'problem-missing', 'project_scope', 'MISSING_REQUIRED_INFORMATION', 'HIGH', false, 'project_foundation', 'free_text')];
};

const actorsMissing: Rule = (ctx) => {
  if (ctx.unsupported) return [];
  if (ctx.hasActors || ctx.hasStakeholders) return [];
  return [Q(ctx, 'Who are the primary users or actors of this system?', 'actors-missing', 'user_actor', 'UNSPECIFIED_ACTOR', 'CRITICAL', true, 'users_and_access', 'free_text')];
};

const stakeholdersMissing: Rule = (ctx) => {
  if (ctx.unsupported) return [];
  if (ctx.hasStakeholders || ctx.hasActors) return [];
  return [Q(ctx, 'Who are the key stakeholders or interested parties?', 'stakeholders-missing', 'stakeholder', 'UNSPECIFIED_ACTOR', 'HIGH', false, 'users_and_access', 'free_text')];
};

const functionalMissing: Rule = (ctx) => {
  if (ctx.unsupported) return [];
  if (ctx.hasFunctionalRequirements) return [];
  return [Q(ctx, 'Which capabilities must the system provide?', 'functional-missing', 'functional_requirement', 'MISSING_REQUIRED_INFORMATION', 'CRITICAL', true, 'functional_behavior', 'free_text')];
};

const nfrMissing: Rule = (ctx) => {
  if (ctx.unsupported) return [];
  if (ctx.hasNonFunctionalRequirements) return [];
  return [Q(ctx, 'Which quality attributes are most important?', 'nfr-missing', 'performance', 'UNSPECIFIED_QUALITY_ATTRIBUTE', 'MEDIUM', false, 'quality_attributes', 'multiple_choice', ['Performance', 'Availability', 'Security', 'Scalability', 'Maintainability'])];
};

const constraintMissing: Rule = (ctx) => {
  if (ctx.unsupported) return [];
  if (ctx.hasConstraints) return [];
  return [Q(ctx, 'Are there technology, budget, schedule, or compliance constraints?', 'constraint-unspecified', 'constraint', 'UNSPECIFIED_CONSTRAINT', 'MEDIUM', false, 'constraints_and_delivery', 'free_text')];
};

const entityMissing: Rule = (ctx) => {
  if (ctx.unsupported) return [];
  if (ctx.hasEntities) return [];
  return [Q(ctx, 'What key data entities will the system manage?', 'entity-unspecified', 'entity', 'MISSING_REQUIRED_INFORMATION', 'MEDIUM', false, 'data_and_rules', 'free_text')];
};

const assumptionMissing: Rule = (ctx) => {
  if (ctx.unsupported) return [];
  if (ctx.hasAssumptions) return [];
  return [Q(ctx, 'What assumptions underlie the system design?', 'assumption-unspecified', 'constraint', 'MISSING_REQUIRED_INFORMATION', 'LOW', false, 'constraints_and_delivery', 'free_text')];
};

const requirementImprecise: Rule = (ctx) => {
  if (ctx.unsupported) return [];
  if (!ctx.hasFunctionalRequirements && !ctx.hasNonFunctionalRequirements) return [];
  const imprecise = [...ctx.requirementValues].filter(
    (v) => v.length < 15 || /\b(fast|cepat|baik|good|easy|mudah|bagus|secure|aman)\b/iu.test(v)
  );
  if (imprecise.length === 0) return [];
  return [Q(ctx, 'Some requirements use imprecise terms. Can you specify measurable targets?', 'requirement-imprecise', 'functional_requirement', 'INCOMPLETE_REQUIREMENT', 'HIGH', false, 'functional_behavior', 'free_text', imprecise)];
};

const qualityImprecise: Rule = (ctx) => {
  if (ctx.unsupported) return [];
  if (!ctx.hasNonFunctionalRequirements) return [];
  const vague = ctx.requirementValues.filter((v) => /\b(fast|cepat|baik|responsive|handal|reliable)\b/iu.test(v));
  if (vague.length === 0) return [];
  return [Q(ctx, 'How should the quality requirements be measured?', 'quality-imprecise', 'performance', 'INCOMPLETE_REQUIREMENT', 'MEDIUM', false, 'quality_attributes', 'free_text', vague)];
};

const authMissing: Rule = (ctx) => {
  if (ctx.unsupported) return [];
  const hasAuth = ctx.requirementValues.some((v) => /\b(login|auth|sign[-\s]?in|log[-\s]?in|masuk|authenticate|otentikasi)\b/iu.test(v));
  if (!hasAuth) return [];
  return [Q(ctx, 'What authentication method should the system use?', 'missing-auth', 'authentication', 'UNSPECIFIED_CONSTRAINT', 'HIGH', false, 'users_and_access', 'single_choice', ['Username/password', 'OAuth/SSO', 'Two-factor'])];
};

const integrationMissing: Rule = (ctx) => {
  if (ctx.unsupported) return [];
  const hasIntegration = ctx.requirementValues.some(
    (v) => /\b(integrate|integration|api|third.party|eksternal|external|service|layanan)\b/iu.test(v)
  );
  if (!hasIntegration) return [];
  return [Q(ctx, 'Which external services or APIs should the system integrate with?', 'missing-integration', 'integration', 'UNSPECIFIED_INTEGRATION', 'HIGH', false, 'integrations', 'free_text')];
};

const reportingMissing: Rule = (ctx) => {
  if (ctx.unsupported) return [];
  const hasReport = ctx.requirementValues.some(
    (v) => /\b(report|laporan|dashboard|analytics|statistik)\b/iu.test(v)
  );
  if (!hasReport) return [];
  return [Q(ctx, 'What reports or analytics should the system provide?', 'missing-reporting', 'reporting', 'MISSING_REQUIRED_INFORMATION', 'MEDIUM', false, 'data_and_rules', 'free_text')];
};

const ambiguousScope: Rule = (ctx) => {
  if (ctx.unsupported) return [];
  if (ctx.scopeClassification !== 'NEEDS_CLARIFICATION') return [];
  return [Q(ctx, 'Is this request about software architecture or system design?', 'ambiguous-scope', 'project_scope', 'AMBIGUOUS_STATEMENT', 'CRITICAL', true, 'project_foundation', 'boolean')];
};

// ─── All Rules ─────────────────────────────────────────

const ALL_RULES: Rule[] = [
  ambiguousScope,
  goalMissing,
  actorsMissing,
  problemMissing,
  functionalMissing,
  stakeholdersMissing,
  nfrMissing,
  constraintMissing,
  entityMissing,
  assumptionMissing,
  requirementImprecise,
  qualityImprecise,
  authMissing,
  integrationMissing,
  reportingMissing,
];

// ─── Deduplicator ─────────────────────────────────────

const deduplicate = (questions: EnrichedClarificationQuestion[]): EnrichedClarificationQuestion[] => {
  const seen = new Set<string>();
  return questions.filter((q) => {
    const key = `${q.category}:${q.reason}:${q.priority}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

// ─── Prioritizer ──────────────────────────────────────

const byPriority = (a: EnrichedClarificationQuestion, b: EnrichedClarificationQuestion): number =>
  PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];

const prioritize = (questions: EnrichedClarificationQuestion[]): EnrichedClarificationQuestion[] =>
  [...questions].sort(byPriority);

// ─── Grouper ──────────────────────────────────────────

const GROUP_ORDER: Record<string, number> = {
  project_foundation: 0,
  users_and_access: 1,
  functional_behavior: 2,
  data_and_rules: 3,
  integrations: 4,
  quality_attributes: 5,
  constraints_and_delivery: 6,
};

const byGroup = (a: EnrichedClarificationQuestion, b: EnrichedClarificationQuestion): number =>
  (GROUP_ORDER[a.group] ?? 99) - (GROUP_ORDER[b.group] ?? 99);

const groupSort = (questions: EnrichedClarificationQuestion[]): EnrichedClarificationQuestion[] =>
  [...questions].sort((a, b) => {
    const g = byGroup(a, b);
    return g !== 0 ? g : byPriority(a, b);
  });

// ─── Limiter ──────────────────────────────────────────

const applyLimits = (
  questions: EnrichedClarificationQuestion[],
  config: ClarificationConfig
): EnrichedClarificationQuestion[] => {
  let result = questions;

  if (config.minimumPriority) {
    const minOrder = PRIORITY_ORDER[config.minimumPriority];
    result = result.filter((q) => PRIORITY_ORDER[q.priority] <= minOrder);
  }

  if (!config.includeOptional) {
    result = result.filter((q) => q.required);
  }

  if (!config.includeLowConfidence) {
    result = result.filter((q) => q.confidence >= 0.7);
  }

  if (config.maxQuestionsPerCategory) {
    const perCat = new Map<string, number>();
    result = result.filter((q) => {
      const count = perCat.get(q.category) ?? 0;
      if (count >= (config.maxQuestionsPerCategory ?? 5)) return false;
      perCat.set(q.category, count + 1);
      return true;
    });
  }

  if (config.maxQuestions) {
    result = result.slice(0, config.maxQuestions);
  }

  return result;
};

// ─── Main Entry Point ─────────────────────────────────

export const generateClarificationQuestions = (
  analysis: RequirementsAnalysis,
  config: ClarificationConfig = {}
): EnrichedClarificationQuestion[] => {
  const mergedConfig: ClarificationConfig = { ...DEFAULT_CLARIFICATION_CONFIG, ...config };
  const ctx = buildClarificationContext(analysis);

  const allQuestions: EnrichedClarificationQuestion[] = [];
  for (const rule of ALL_RULES) {
    allQuestions.push(...rule(ctx));
  }

  const deduped = deduplicate(allQuestions);
  const prioritized = prioritize(deduped);
  const grouped = groupSort(prioritized);
  const limited = applyLimits(grouped, mergedConfig);

  return limited;
};

// ─── Answer Validation ───────────────────────────────

export const validateClarificationAnswer = (
  answer: string,
  question: EnrichedClarificationQuestion
): string | null => {
  const trimmed = answer.trim();
  if (trimmed.length === 0) return 'Answer must not be empty';

  if (question.expectedAnswerType === 'boolean') {
    const lower = trimmed.toLocaleLowerCase('en-US');
    if (!['yes', 'no', 'ya', 'tidak', 'y', 'n', 'true', 'false'].includes(lower)) {
      return 'Answer must be yes or no';
    }
  }

  if (question.expectedAnswerType === 'number') {
    if (!/^\d+(?:[.,]\d+)?$/.test(trimmed)) {
      return 'Answer must be a number';
    }
  }

  if (question.suggestedOptions && question.suggestedOptions.length > 0) {
    if (question.expectedAnswerType === 'single_choice') {
      const matched = question.suggestedOptions.some(
        (opt) => opt.toLocaleLowerCase('en-US') === trimmed.toLocaleLowerCase('en-US')
      );
      if (!matched) return `Answer must be one of: ${question.suggestedOptions.join(', ')}`;
    }
  }

  return null;
};
