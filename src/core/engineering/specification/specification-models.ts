import type { EngineeringMetadata, EngineeringSpecificationId } from '../models.js';
import { ENGINEERING_SCHEMA_VERSION } from '../models.js';

export type SpecificationPhase =
  | 'draft'
  | 'reviewing'
  | 'approved'
  | 'superseded'
  | 'cancelled';

export const SPECIFICATION_PHASES = Object.freeze([
  'draft', 'reviewing', 'approved', 'superseded', 'cancelled',
] as const satisfies readonly SpecificationPhase[]);

export type FunctionalScope = Readonly<{
  description: string;
  features: readonly string[];
  userStories?: readonly string[];
  acceptanceCriteria: readonly string[];
}>;

export type TechnicalScope = Readonly<{
  description: string;
  components: readonly string[];
  technologies: readonly string[];
  constraints: readonly string[];
}>;

export type AffectedComponent = Readonly<{
  name: string;
  changeType: 'add' | 'modify' | 'delete' | 'deprecate';
  risk: 'low' | 'medium' | 'high';
  description: string;
}>;

export type RequiredContract = Readonly<{
  contractId: string;
  kind: 'api' | 'event' | 'repository' | 'service' | 'adapter';
  direction: 'inbound' | 'outbound' | 'internal';
  description: string;
}>;

export type DataChange = Readonly<{
  entity: string;
  changeType: 'add' | 'modify' | 'delete';
  description: string;
  backwardCompatible: boolean;
}>;

export type ApiChange = Readonly<{
  endpoint: string;
  method?: string;
  changeType: 'add' | 'modify' | 'delete' | 'deprecate';
  backwardCompatible: boolean;
  description: string;
}>;

export type InfrastructureChange = Readonly<{
  resource: string;
  provider?: string;
  changeType: 'add' | 'modify' | 'delete';
  requiresApproval: boolean;
  description: string;
}>;

export type SecurityRequirement = Readonly<{
  control: string;
  description: string;
  severity: 'must' | 'should' | 'recommended';
  verificationMethod: string;
}>;

export type OperationalRequirement = Readonly<{
  category: string;
  description: string;
  severity: 'must' | 'should' | 'recommended';
}>;

export type CompatibilityRequirement = Readonly<{
  withVersion: string;
  description: string;
  severity: 'must' | 'should';
}>;

export type MigrationRequirement = Readonly<{
  description: string;
  backwardCompatible: boolean;
  rollbackStrategy: string;
}>;

export type TestRequirement = Readonly<{
  category: string;
  description: string;
  required: boolean;
  minCoverage?: number;
}>;

export type DocRequirement = Readonly<{
  category: string;
  description: string;
  audience: string;
  required: boolean;
}>;

export type OutOfScope = Readonly<{
  item: string;
  reason: string;
}>;

export type Assumption = Readonly<{
  id: string;
  description: string;
  impact: string;
}>;

export type UnresolvedQuestion = Readonly<{
  id: string;
  question: string;
  raisedBy: string;
  priority: 'low' | 'medium' | 'high' | 'blocking';
}>;

export type EngineeringSpecification = Readonly<{
  schemaVersion: typeof ENGINEERING_SCHEMA_VERSION;
  specificationId: EngineeringSpecificationId;
  name: string;
  version: string;
  phase: SpecificationPhase;
  projectId: string;
  architectureArtifactRef?: string;
  blueprintRef?: string;
  roadmapRef?: string;

  functionalScope: FunctionalScope;
  technicalScope: TechnicalScope;
  affectedComponents: readonly AffectedComponent[];
  requiredContracts: readonly RequiredContract[];
  dataChanges: readonly DataChange[];
  apiChanges: readonly ApiChange[];
  infrastructureChanges: readonly InfrastructureChange[];

  securityRequirements: readonly SecurityRequirement[];
  operationalRequirements: readonly OperationalRequirement[];
  compatibilityRequirements: readonly CompatibilityRequirement[];
  migrationRequirements: readonly MigrationRequirement[];
  testRequirements: readonly TestRequirement[];
  documentationRequirements: readonly DocRequirement[];

  acceptanceCriteria: readonly string[];
  outOfScope: readonly OutOfScope[];
  assumptions: readonly Assumption[];
  unresolvedQuestions: readonly UnresolvedQuestion[];

  createdAt: string;
  updatedAt: string;
  metadata: EngineeringMetadata;
}>;

export const createSpecificationId = (id?: string): EngineeringSpecificationId =>
  id ?? `eng-spec-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export const createFunctionalScope = (scope: FunctionalScope): FunctionalScope =>
  Object.freeze({ ...scope, features: Object.freeze([...scope.features]), acceptanceCriteria: Object.freeze([...scope.acceptanceCriteria]), ...(scope.userStories ? { userStories: Object.freeze([...scope.userStories]) } : {}) });

export const createTechnicalScope = (scope: TechnicalScope): TechnicalScope =>
  Object.freeze({ ...scope, components: Object.freeze([...scope.components]), technologies: Object.freeze([...scope.technologies]), constraints: Object.freeze([...scope.constraints]) });
