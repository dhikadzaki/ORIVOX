import type { ScopeEvaluation } from '../identity/index.js';

export type RequirementsAnalysisStatus =
  | 'COMPLETE'
  | 'PARTIAL'
  | 'NEEDS_CLARIFICATION'
  | 'OUT_OF_SCOPE';

export type AnalysisMode =
  | 'DETERMINISTIC'
  | 'AI_ENRICHED'
  | 'DETERMINISTIC_FALLBACK';

export type ProvenanceKind =
  | 'USER_EXPLICIT'
  | 'DETERMINISTIC_INFERENCE'
  | 'AI_SUGGESTION';

export type ConfirmationState = 'CONFIRMED' | 'UNCONFIRMED';

export type RequirementModality =
  | 'MUST'
  | 'SHOULD'
  | 'MAY'
  | 'UNSPECIFIED';

export type RequirementsSection =
  | 'scope'
  | 'projectGoal'
  | 'problemStatement'
  | 'stakeholders'
  | 'actors'
  | 'functionalRequirements'
  | 'nonFunctionalRequirements'
  | 'businessRules'
  | 'constraints'
  | 'assumptions'
  | 'entities'
  | 'boundedContexts'
  | 'domainEvents'
  | 'risks'
  | 'ambiguities'
  | 'clarificationQuestions';

export interface EvidenceReference {
  source: 'USER_INPUT';
  startOffset: number;
  endOffset: number;
  quote: string;
}

export interface ItemProvenance {
  kind: ProvenanceKind;
  confirmation: ConfirmationState;
  evidence: EvidenceReference[];
  provider?: string;
  model?: string;
}

export interface AnalysisItem {
  id: string;
  value: string;
  confidence: number;
  provenance: ItemProvenance;
}

export interface RequirementItem extends AnalysisItem {
  modality: RequirementModality;
  actorRefs: string[];
  entityRefs: string[];
}

export type RiskItem = AnalysisItem;

export type AmbiguityItem = AnalysisItem;

export interface ClarificationQuestion extends AnalysisItem {
  required: boolean;
  section: RequirementsSection;
}

export interface ProvenanceSummary {
  byKind: Record<ProvenanceKind, number>;
  byConfirmation: Record<ConfirmationState, number>;
}

export interface RequirementsAnalysis {
  schemaVersion: 1;
  id: string;
  originalInput: string;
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
  risks: RiskItem[];
  ambiguities: AmbiguityItem[];
  clarificationQuestions: ClarificationQuestion[];
  scopeEvaluation: ScopeEvaluation;
  status: RequirementsAnalysisStatus;
  confidence: number;
  mode: AnalysisMode;
  provenanceSummary: ProvenanceSummary;
  createdAt: string;
  updatedAt: string;
}

export interface RequirementsAnalysisDraft {
  originalInput: string;
  scopeEvaluation: ScopeEvaluation;
  projectGoal?: AnalysisItem | null;
  problemStatement?: AnalysisItem | null;
  stakeholders?: AnalysisItem[];
  actors?: AnalysisItem[];
  functionalRequirements?: RequirementItem[];
  nonFunctionalRequirements?: RequirementItem[];
  businessRules?: AnalysisItem[];
  constraints?: AnalysisItem[];
  assumptions?: AnalysisItem[];
  entities?: AnalysisItem[];
  boundedContexts?: AnalysisItem[];
  domainEvents?: AnalysisItem[];
  risks?: RiskItem[];
  ambiguities?: AmbiguityItem[];
  clarificationQuestions?: ClarificationQuestion[];
  mode?: AnalysisMode;
  createdAt?: string;
  updatedAt?: string;
}

export interface RequirementsFinalizationOptions {
  now?: string;
  mode?: AnalysisMode;
}

export type RequirementsAiSuggestions = Partial<
  Pick<
    RequirementsAnalysisDraft,
    | 'projectGoal'
    | 'problemStatement'
    | 'stakeholders'
    | 'actors'
    | 'functionalRequirements'
    | 'nonFunctionalRequirements'
    | 'businessRules'
    | 'constraints'
    | 'assumptions'
    | 'entities'
    | 'boundedContexts'
    | 'domainEvents'
    | 'risks'
    | 'ambiguities'
    | 'clarificationQuestions'
  >
>;

export interface DeterministicAnalysisOptions {
  now?: string;
  mode?: 'DETERMINISTIC' | 'DETERMINISTIC_FALLBACK';
  inferenceConfidence?: number;
}
