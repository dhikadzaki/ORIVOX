import {
  createConfidence,
  type AnalysisMetadata,
  type AnalysisProvenance,
  type AnalysisSource,
  type DomainActor,
  type DomainBoundedContext,
  type DomainBusinessRule,
  type DomainClarificationQuestion,
  type DomainConstraint,
  type DomainDomainEvent,
  type DomainEntity,
  type DomainRequirement,
  type DomainRequirementsAnalysis,
  type DomainRisk,
  type DomainStakeholder,
  type ProvenanceOrigin,
  type RequirementModality,
  type RequirementStatus,
  type RequirementType,
  type RiskSeverity,
} from './domain.types.js';

export { createConfidence } from './domain.types.js';

let idCounter = 0;

export const createDomainId = (prefix: string): string => {
  idCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${idCounter.toString(36)}`;
};

export const createActor = (
  name: string,
  provenance: AnalysisProvenance,
  description?: string
): DomainActor => ({
  id: createDomainId('actor'),
  name,
  ...(description === undefined ? {} : { description }),
  provenance,
});

export const createStakeholder = (
  name: string,
  provenance: AnalysisProvenance,
  role?: string
): DomainStakeholder => ({
  id: createDomainId('stakeholder'),
  name,
  ...(role === undefined ? {} : { role }),
  provenance,
});

export const createBusinessRule = (
  description: string,
  provenance: AnalysisProvenance
): DomainBusinessRule => ({
  id: createDomainId('rule'),
  description,
  provenance,
});

export const createConstraint = (
  description: string,
  constraintType: DomainConstraint['constraintType'],
  provenance: AnalysisProvenance
): DomainConstraint => ({
  id: createDomainId('constraint'),
  description,
  constraintType,
  provenance,
});

export const createEntity = (
  name: string,
  provenance: AnalysisProvenance,
  description?: string
): DomainEntity => ({
  id: createDomainId('entity'),
  name,
  ...(description === undefined ? {} : { description }),
  provenance,
});

export const createBoundedContext = (
  name: string,
  provenance: AnalysisProvenance,
  description?: string
): DomainBoundedContext => ({
  id: createDomainId('context'),
  name,
  ...(description === undefined ? {} : { description }),
  provenance,
});

export const createDomainEvent = (
  name: string,
  provenance: AnalysisProvenance,
  description?: string
): DomainDomainEvent => ({
  id: createDomainId('event'),
  name,
  ...(description === undefined ? {} : { description }),
  provenance,
});

export const createRisk = (
  description: string,
  severity: RiskSeverity,
  provenance: AnalysisProvenance
): DomainRisk => ({
  id: createDomainId('risk'),
  description,
  severity,
  provenance,
});

export const createRequirement = (
  type: RequirementType,
  status: RequirementStatus,
  description: string,
  provenance: AnalysisProvenance,
  modality: RequirementModality = 'unspecified',
  actorIds: string[] = [],
  entityIds: string[] = []
): DomainRequirement => ({
  id: createDomainId('req'),
  type,
  status,
  description,
  modality,
  actorIds,
  entityIds,
  provenance,
});

export const createClarificationQuestion = (
  question: string,
  section: string,
  required: boolean,
  provenance: AnalysisProvenance
): DomainClarificationQuestion => ({
  id: createDomainId('question'),
  question,
  section,
  required,
  provenance,
});

export const createProvenance = (
  origin: ProvenanceOrigin,
  confidence: number,
  provider?: string,
  model?: string
): AnalysisProvenance => ({
  origin,
  confidence: createConfidence(confidence).score,
  ...(provider === undefined ? {} : { provider }),
  ...(model === undefined ? {} : { model }),
});

export const createMetadata = (
  analysisId: string,
  source: AnalysisSource,
  now?: string
): AnalysisMetadata => {
  const timestamp = now ?? new Date().toISOString();
  return {
    schemaVersion: 1,
    analysisId,
    source,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
};

export const createDomainAnalysis = (
  metadata: AnalysisMetadata,
  overrides?: Partial<DomainRequirementsAnalysis>
): DomainRequirementsAnalysis => ({
  metadata,
  stakeholders: [],
  actors: [],
  requirements: [],
  businessRules: [],
  constraints: [],
  entities: [],
  boundedContexts: [],
  domainEvents: [],
  risks: [],
  clarificationQuestions: [],
  status: 'partial',
  ...overrides,
});
