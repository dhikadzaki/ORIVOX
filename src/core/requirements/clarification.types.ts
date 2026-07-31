import type { ClarificationQuestion } from './requirements.types.js';

// ─── Categories ───────────────────────────────────────

export type ClarificationCategory =
  | 'project_goal'
  | 'project_scope'
  | 'user_actor'
  | 'stakeholder'
  | 'functional_requirement'
  | 'business_rule'
  | 'entity'
  | 'workflow'
  | 'authentication'
  | 'authorization'
  | 'integration'
  | 'platform'
  | 'technology'
  | 'database'
  | 'deployment'
  | 'security'
  | 'performance'
  | 'availability'
  | 'scalability'
  | 'localization'
  | 'accessibility'
  | 'compliance'
  | 'payment'
  | 'notification'
  | 'reporting'
  | 'data_retention'
  | 'backup'
  | 'migration'
  | 'external_service'
  | 'constraint'
  | 'acceptance_criteria'
  | 'timeline'
  | 'priority';

// ─── Reasons ──────────────────────────────────────────

export type ClarificationReason =
  | 'MISSING_REQUIRED_INFORMATION'
  | 'AMBIGUOUS_STATEMENT'
  | 'CONFLICTING_REQUIREMENTS'
  | 'INCOMPLETE_REQUIREMENT'
  | 'UNSPECIFIED_ACTOR'
  | 'UNSPECIFIED_TARGET'
  | 'UNSPECIFIED_TRIGGER'
  | 'UNSPECIFIED_OUTCOME'
  | 'UNSPECIFIED_CONSTRAINT'
  | 'UNSPECIFIED_INTEGRATION'
  | 'UNSPECIFIED_QUALITY_ATTRIBUTE'
  | 'LOW_CONFIDENCE_EXTRACTION';

// ─── Priority ─────────────────────────────────────────

export type ClarificationPriority = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

export const PRIORITY_ORDER: Record<ClarificationPriority, number> = {
  CRITICAL: 0,
  HIGH: 1,
  MEDIUM: 2,
  LOW: 3,
};

// ─── Expected Answer Types ─────────────────────────────

export type ExpectedAnswerType =
  | 'free_text'
  | 'single_choice'
  | 'multiple_choice'
  | 'boolean'
  | 'number'
  | 'date'
  | 'duration'
  | 'actor_reference'
  | 'entity_reference'
  | 'requirement_reference'
  | 'technology_reference';

// ─── Question Status ──────────────────────────────────

export type ClarificationQuestionStatus = 'open' | 'answered';

// ─── Question Group ──────────────────────────────────

export type ClarificationGroup =
  | 'project_foundation'
  | 'users_and_access'
  | 'functional_behavior'
  | 'data_and_rules'
  | 'integrations'
  | 'quality_attributes'
  | 'constraints_and_delivery';

// ─── Enriched Clarification Question ─────────────────

export interface EnrichedClarificationQuestion {
  id: string;
  question: string;
  category: ClarificationCategory;
  reason: ClarificationReason;
  priority: ClarificationPriority;
  status: ClarificationQuestionStatus;
  required: boolean;
  confidence: number;
  provenance: {
    kind: 'DETERMINISTIC_INFERENCE';
    ruleId: string;
    sourceIds: string[];
  };
  group: ClarificationGroup;
  relatedRequirementIds: string[];
  relatedEntityIds: string[];
  expectedAnswerType: ExpectedAnswerType;
  suggestedOptions?: string[];
  language: 'en' | 'id';
}

// ─── Clarification Rule ──────────────────────────────

export interface ClarificationRuleResult {
  questions: EnrichedClarificationQuestion[];
}

export interface ClarificationRule {
  id: string;
  evaluate(context: ClarificationContext): ClarificationRuleResult;
}

// ─── Clarification Context ──────────────────────────

export interface ClarificationContext {
  hasGoal: boolean;
  hasProblemStatement: boolean;
  hasActors: boolean;
  hasStakeholders: boolean;
  hasFunctionalRequirements: boolean;
  hasNonFunctionalRequirements: boolean;
  hasConstraints: boolean;
  hasAssumptions: boolean;
  hasEntities: boolean;
  hasBoundedContexts: boolean;
  hasDomainEvents: boolean;
  hasRisks: boolean;
  hasBusinessRules: boolean;
  hasAmbiguities: boolean;
  goalValue: string | null;
  functionalCount: number;
  nfrCount: number;
  actorValues: string[];
  constraintValues: string[];
  requirementValues: string[];
  entityValues: string[];
  hasModalityDetected: boolean;
  language: 'en' | 'id';
  scopeClassification: string;
  unsupported: boolean;
}

// ─── Answer ──────────────────────────────────────────

export interface ClarificationAnswer {
  questionId: string;
  answer: string;
  answeredAt: string;
}

// ─── Config ──────────────────────────────────────────

export interface ClarificationConfig {
  maxQuestions?: number;
  maxQuestionsPerCategory?: number;
  minimumPriority?: ClarificationPriority;
  language?: 'en' | 'id';
  includeOptional?: boolean;
  includeLowConfidence?: boolean;
}

export const DEFAULT_CLARIFICATION_CONFIG: ClarificationConfig = {
  maxQuestions: 20,
  maxQuestionsPerCategory: 5,
  minimumPriority: 'LOW',
  includeOptional: true,
  includeLowConfidence: true,
};

// ─── Conversion to existing type ─────────────────────

export const toClarificationQuestion = (
  eq: EnrichedClarificationQuestion
): ClarificationQuestion => ({
  id: eq.id,
  value: eq.question,
  confidence: eq.confidence,
  provenance: {
    kind: eq.provenance.kind,
    confirmation: eq.required ? 'CONFIRMED' : 'UNCONFIRMED',
    evidence: [],
  },
  required: eq.required,
  section: 'clarificationQuestions',
});
