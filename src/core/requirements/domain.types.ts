// ─── Requirement Type ───────────────────────────────

export type RequirementType =
  | 'functional'
  | 'non-functional'
  | 'business'
  | 'constraint'
  | 'assumption';

// ─── Requirement Status ─────────────────────────────

export type RequirementStatus =
  | 'proposed'
  | 'accepted'
  | 'verified'
  | 'deferred';

// ─── Analysis Confidence (value object) ─────────────

export interface AnalysisConfidence {
  score: number;
  label: 'high' | 'medium' | 'low';
}

export const createConfidence = (score: number): AnalysisConfidence => ({
  score: Math.round(Math.max(0, Math.min(1, score)) * 1000) / 1000,
  label: score >= 0.8 ? 'high' : score >= 0.5 ? 'medium' : 'low',
});

// ─── Analysis Provenance ────────────────────────────

export type ProvenanceOrigin =
  | 'user-stated'
  | 'deterministic'
  | 'ai-suggested'
  | 'imported';

export interface AnalysisProvenance {
  origin: ProvenanceOrigin;
  confidence: number;
  provider?: string;
  model?: string;
  evidence?: DomainEvidence[];
}

export interface DomainEvidence {
  source: 'user-input' | 'knowledge' | 'inference';
  excerpt?: string;
  location?: string;
}

// ─── Analysis Metadata ──────────────────────────────

export type AnalysisSource = 'deterministic' | 'ai-enhanced' | 'deterministic-fallback';

export interface AnalysisMetadata {
  schemaVersion: number;
  analysisId: string;
  createdAt: string;
  updatedAt: string;
  source: AnalysisSource;
}

// ─── Dedicated Domain Types ─────────────────────────

export interface DomainActor {
  id: string;
  name: string;
  description?: string;
  provenance: AnalysisProvenance;
}

export interface DomainStakeholder {
  id: string;
  name: string;
  role?: string;
  provenance: AnalysisProvenance;
}

export interface DomainBusinessRule {
  id: string;
  description: string;
  provenance: AnalysisProvenance;
}

export type ConstraintType = 'technology' | 'budget' | 'schedule' | 'compliance' | 'other';

export interface DomainConstraint {
  id: string;
  description: string;
  constraintType: ConstraintType;
  provenance: AnalysisProvenance;
}

export interface DomainEntity {
  id: string;
  name: string;
  description?: string;
  provenance: AnalysisProvenance;
}

export interface DomainBoundedContext {
  id: string;
  name: string;
  description?: string;
  provenance: AnalysisProvenance;
}

export interface DomainDomainEvent {
  id: string;
  name: string;
  description?: string;
  provenance: AnalysisProvenance;
}

export type RiskSeverity = 'high' | 'medium' | 'low';

export interface DomainRisk {
  id: string;
  description: string;
  severity: RiskSeverity;
  provenance: AnalysisProvenance;
}

export type RequirementModality = 'must' | 'should' | 'may' | 'unspecified';

// ─── Requirement ────────────────────────────────────

export interface DomainRequirement {
  id: string;
  type: RequirementType;
  status: RequirementStatus;
  description: string;
  modality: RequirementModality;
  actorIds: string[];
  entityIds: string[];
  provenance: AnalysisProvenance;
}

// ─── Clarification Question ─────────────────────────

export interface DomainClarificationQuestion {
  id: string;
  question: string;
  section: string;
  required: boolean;
  provenance: AnalysisProvenance;
}

// ─── Requirements Analysis (canonical) ─────────────

export interface DomainRequirementsAnalysis {
  metadata: AnalysisMetadata;
  projectGoal?: string;
  problemStatement?: string;
  stakeholders: DomainStakeholder[];
  actors: DomainActor[];
  requirements: DomainRequirement[];
  businessRules: DomainBusinessRule[];
  constraints: DomainConstraint[];
  entities: DomainEntity[];
  boundedContexts: DomainBoundedContext[];
  domainEvents: DomainDomainEvent[];
  risks: DomainRisk[];
  clarificationQuestions: DomainClarificationQuestion[];
  scopeEvaluation?: unknown;
  status: 'complete' | 'partial' | 'needs-clarification' | 'out-of-scope';
}
