export const DOMAIN_DISCOVERY_SCHEMA_VERSION = '1.0';

export type DomainClassification = 'core' | 'supporting' | 'generic';

export const DOMAIN_CLASSIFICATIONS = Object.freeze([
  'core', 'supporting', 'generic',
] as const satisfies readonly DomainClassification[]);

export type ContextRelationshipType =
  | 'partnership'
  | 'shared_kernel'
  | 'customer_supplier'
  | 'conformist'
  | 'anticorruption_layer'
  | 'open_host_service'
  | 'published_language'
  | 'separate_ways'
  | 'big_ball_of_mud';

export const CONTEXT_RELATIONSHIP_TYPES = Object.freeze([
  'partnership', 'shared_kernel', 'customer_supplier', 'conformist',
  'anticorruption_layer', 'open_host_service', 'published_language',
  'separate_ways', 'big_ball_of_mud',
] as const satisfies readonly ContextRelationshipType[]);

export type CouplingType = 'temporal' | 'spatial' | 'logical' | 'functional' | 'data' | 'none';

export const COUPLING_TYPES = Object.freeze([
  'temporal', 'spatial', 'logical', 'functional', 'data', 'none',
] as const satisfies readonly CouplingType[]);

export type DomainTerm = Readonly<{
  termId: string;
  projectId: string;
  term: string;
  definition: string;
  synonyms: readonly string[];
  antonyms: readonly string[];
  contextIds: readonly string[];
  tags: readonly string[];
  version: number;
  createdAt: string;
  updatedAt: string;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

export type UbiquitousLanguageEntry = Readonly<{
  entryId: string;
  projectId: string;
  term: string;
  definition: string;
  language: string;
  sourceContext: string;
  aliases: readonly string[];
  tags: readonly string[];
  version: number;
  createdAt: string;
  updatedAt: string;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

export type BusinessCapability = Readonly<{
  capabilityId: string;
  projectId: string;
  name: string;
  description: string;
  classification: DomainClassification;
  parentCapabilityId?: string;
  subCapabilities: readonly string[];
  processIds: readonly string[];
  tags: readonly string[];
  version: number;
  createdAt: string;
  updatedAt: string;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

export type DomainProcess = Readonly<{
  processId: string;
  projectId: string;
  name: string;
  description: string;
  inputs: readonly string[];
  outputs: readonly string[];
  actors: readonly string[];
  steps: readonly string[];
  tags: readonly string[];
  version: number;
  createdAt: string;
  updatedAt: string;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

export type DomainEvent = Readonly<{
  eventId: string;
  projectId: string;
  name: string;
  description: string;
  sourceContextId?: string;
  payload: readonly string[];
  triggers: readonly string[];
  tags: readonly string[];
  version: number;
  createdAt: string;
  updatedAt: string;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

export type CommandCandidate = Readonly<{
  commandId: string;
  projectId: string;
  name: string;
  description: string;
  preconditions: readonly string[];
  postconditions: readonly string[];
  handlingContextId?: string;
  tags: readonly string[];
  version: number;
  createdAt: string;
  updatedAt: string;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

export type PolicyCandidate = Readonly<{
  policyId: string;
  projectId: string;
  name: string;
  condition: string;
  action: string;
  description: string;
  tags: readonly string[];
  version: number;
  createdAt: string;
  updatedAt: string;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

export type EntityCandidate = Readonly<{
  entityId: string;
  projectId: string;
  name: string;
  description: string;
  attributes: readonly string[];
  behaviors: readonly string[];
  aggregateId?: string;
  tags: readonly string[];
  version: number;
  createdAt: string;
  updatedAt: string;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

export type ValueObjectCandidate = Readonly<{
  valueObjectId: string;
  projectId: string;
  name: string;
  description: string;
  attributes: readonly string[];
  immutability: boolean;
  tags: readonly string[];
  version: number;
  createdAt: string;
  updatedAt: string;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

export type AggregateCandidate = Readonly<{
  aggregateId: string;
  projectId: string;
  name: string;
  description: string;
  rootEntityId: string;
  entityIds: readonly string[];
  valueObjectIds: readonly string[];
  invariantRules: readonly string[];
  tags: readonly string[];
  version: number;
  createdAt: string;
  updatedAt: string;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

export type BoundedContextCandidate = Readonly<{
  contextId: string;
  projectId: string;
  name: string;
  description: string;
  classification: DomainClassification;
  entities: readonly string[];
  valueObjects: readonly string[];
  aggregates: readonly string[];
  domainEvents: readonly string[];
  commands: readonly string[];
  policies: readonly string[];
  processes: readonly string[];
  capabilities: readonly string[];
  tags: readonly string[];
  version: number;
  createdAt: string;
  updatedAt: string;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

export type ContextRelationship = Readonly<{
  relationshipId: string;
  projectId: string;
  sourceContextId: string;
  targetContextId: string;
  relationshipType: ContextRelationshipType;
  description: string;
  couplingType: CouplingType;
  sharedLanguage: readonly string[];
  tags: readonly string[];
  version: number;
  createdAt: string;
  updatedAt: string;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

export type ContextMap = Readonly<{
  mapId: string;
  projectId: string;
  contexts: readonly BoundedContextCandidate[];
  relationships: readonly ContextRelationship[];
  version: number;
  createdAt: string;
  updatedAt: string;
}>;

export type Ambiguity = Readonly<{
  ambiguityId: string;
  sourceTermId: string;
  targetTermId: string;
  description: string;
  severity: 'high' | 'medium' | 'low';
}>;

export type VocabularyCollision = Readonly<{
  collisionId: string;
  term: string;
  contextIds: readonly string[];
  conflictingDefinitions: readonly string[];
  severity: 'high' | 'medium' | 'low';
}>;

export type ResponsibilityOverlap = Readonly<{
  overlapId: string;
  contextIdA: string;
  contextIdB: string;
  overlappingCapability: string;
  description: string;
  severity: 'high' | 'medium' | 'low';
}>;

export type ContextCoupling = Readonly<{
  couplingId: string;
  contextIdA: string;
  contextIdB: string;
  couplingType: CouplingType;
  strength: number;
  description: string;
}>;

const sanitizeSegment = (value: string): string => {
  const normalized = value.trim().toLowerCase().replace(/[^a-z0-9]+/gu, '.').replace(/^\.+|\.+$/gu, '');
  return normalized.length > 0 ? normalized : 'ref';
};

export const deterministicDomainTermId = (projectId: string, term: string): string =>
  `dd.term.${sanitizeSegment(projectId)}.${sanitizeSegment(term)}`;

export const deterministicUbiquitousLanguageEntryId = (projectId: string, term: string): string =>
  `dd.ule.${sanitizeSegment(projectId)}.${sanitizeSegment(term)}`;

export const deterministicBusinessCapabilityId = (projectId: string, name: string): string =>
  `dd.capability.${sanitizeSegment(projectId)}.${sanitizeSegment(name)}`;

export const deterministicDomainProcessId = (projectId: string, name: string): string =>
  `dd.process.${sanitizeSegment(projectId)}.${sanitizeSegment(name)}`;

export const deterministicDomainEventId = (projectId: string, name: string): string =>
  `dd.event.${sanitizeSegment(projectId)}.${sanitizeSegment(name)}`;

export const deterministicCommandCandidateId = (projectId: string, name: string): string =>
  `dd.command.${sanitizeSegment(projectId)}.${sanitizeSegment(name)}`;

export const deterministicPolicyCandidateId = (projectId: string, name: string): string =>
  `dd.policy.${sanitizeSegment(projectId)}.${sanitizeSegment(name)}`;

export const deterministicEntityCandidateId = (projectId: string, name: string): string =>
  `dd.entity.${sanitizeSegment(projectId)}.${sanitizeSegment(name)}`;

export const deterministicValueObjectCandidateId = (projectId: string, name: string): string =>
  `dd.vo.${sanitizeSegment(projectId)}.${sanitizeSegment(name)}`;

export const deterministicAggregateCandidateId = (projectId: string, name: string): string =>
  `dd.aggregate.${sanitizeSegment(projectId)}.${sanitizeSegment(name)}`;

export const deterministicBoundedContextId = (projectId: string, name: string): string =>
  `dd.context.${sanitizeSegment(projectId)}.${sanitizeSegment(name)}`;

export const deterministicContextRelationshipId = (projectId: string, index: number): string =>
  `dd.relationship.${sanitizeSegment(projectId)}.${index.toString().padStart(3, '0')}`;

export const deterministicAmbiguityId = (projectId: string, index: number): string =>
  `dd.ambiguity.${sanitizeSegment(projectId)}.${index.toString().padStart(3, '0')}`;
