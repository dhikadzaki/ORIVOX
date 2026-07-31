export const ROADMAP_SCHEMA_VERSION = '1.0';

export type DependencyType = 'blocks' | 'requires' | 'triggers' | 'informs' | 'duplicates' | 'conflicts';

export const DEPENDENCY_TYPES = Object.freeze([
  'blocks', 'requires', 'triggers', 'informs', 'duplicates', 'conflicts',
] as const satisfies readonly DependencyType[]);

export type TaskCategory = 'technical' | 'migration' | 'security' | 'testing' | 'documentation';

export type InitiativeStatus = 'draft' | 'planned' | 'in_progress' | 'completed' | 'cancelled' | 'blocked';

export type RoadmapPriority = 'critical' | 'high' | 'medium' | 'low';

export type Dependency = Readonly<{
  type: DependencyType;
  sourceId: string;
  targetId: string;
  description?: string;
}>;

export type ImplementationInitiative = Readonly<{
  schemaVersion: typeof ROADMAP_SCHEMA_VERSION;
  initiativeId: string;
  projectId: string;
  name: string;
  description: string;
  epics: readonly string[];
  status: InitiativeStatus;
  priority: RoadmapPriority;
  dependencies: readonly Dependency[];
  risks: readonly string[];
  capabilities: readonly string[];
  tags: readonly string[];
  version: number;
  createdAt: string;
  updatedAt: string;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

export type Epic = Readonly<{
  schemaVersion: typeof ROADMAP_SCHEMA_VERSION;
  epicId: string;
  projectId: string;
  initiativeId: string;
  name: string;
  description: string;
  features: readonly string[];
  acceptanceCriteria: readonly AcceptanceCriterion[];
  status: InitiativeStatus;
  priority: RoadmapPriority;
  dependencies: readonly Dependency[];
  risks: readonly string[];
  estimateRange: EstimateRange;
  version: number;
  createdAt: string;
  updatedAt: string;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

export type Feature = Readonly<{
  schemaVersion: typeof ROADMAP_SCHEMA_VERSION;
  featureId: string;
  projectId: string;
  epicId: string;
  name: string;
  description: string;
  tasks: readonly string[];
  acceptanceCriteria: readonly AcceptanceCriterion[];
  status: InitiativeStatus;
  priority: RoadmapPriority;
  dependencies: readonly Dependency[];
  version: number;
  createdAt: string;
  updatedAt: string;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

export type AcceptanceCriterion = Readonly<{
  description: string;
  verificationMethod: 'test' | 'review' | 'demonstration' | 'measurement';
  acceptanceThreshold?: string;
}>;

export type DefinitionOfDone = Readonly<{
  criteria: readonly AcceptanceCriterion[];
  requiresReview: boolean;
  requiresTesting: boolean;
  requiresDocumentation: boolean;
  requiresSecurityApproval: boolean;
}>;

export type RequiredCapability = Readonly<{
  capabilityId: string;
  name: string;
  description: string;
  proficiencyLevel: 'expert' | 'advanced' | 'intermediate' | 'beginner';
  available: boolean;
  gaps: readonly string[];
}>;

export type Risk = Readonly<{
  riskId: string;
  description: string;
  category: 'technical' | 'schedule' | 'resource' | 'dependency' | 'security' | 'compliance';
  likelihood: 'high' | 'medium' | 'low';
  impact: 'high' | 'medium' | 'low';
  mitigationStrategy?: string;
}>;

export type EstimateRange = Readonly<{
  optimistic: number;
  mostLikely: number;
  pessimistic: number;
  unit: 'hours' | 'days' | 'weeks' | 'sprints';
}>;

export type Uncertainty = Readonly<{
  factor: string;
  impact: string;
  probability: number;
  mitigationStrategy?: string;
}>;

export type Task = Readonly<{
  schemaVersion: typeof ROADMAP_SCHEMA_VERSION;
  taskId: string;
  projectId: string;
  featureId: string;
  name: string;
  description: string;
  category: TaskCategory;
  status: InitiativeStatus;
  priority: RoadmapPriority;
  dependencies: readonly Dependency[];
  estimateRange: EstimateRange;
  owner?: string;
  version: number;
  createdAt: string;
  updatedAt: string;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

export type TechnicalTask = Readonly<Task & { category: 'technical'; technologyRef?: string }>;
export type MigrationTask = Readonly<Task & { category: 'migration'; migrationWaveRef?: string }>;
export type SecurityTask = Readonly<Task & { category: 'security'; securityStandard?: string }>;
export type TestingTask = Readonly<Task & { category: 'testing'; testType?: string }>;
export type DocTask = Readonly<Task & { category: 'documentation'; docType?: string }>;

export type Sequencing = Readonly<{
  initiativeOrder: readonly string[];
  criticalPath: CriticalPath;
  parallelizable: ParallelizableTasks;
  blocked: readonly BlockedTask[];
  recommendations: readonly string[];
}>;

export type CriticalPath = Readonly<{
  path: readonly string[];
  totalDuration: string;
  risks: readonly string[];
  flexibilities: readonly string[];
}>;

export type ParallelizableTasks = Readonly<{
  groups: readonly (readonly string[])[];
  sharedResources: readonly string[];
  coordinationPoints: readonly string[];
}>;

export type BlockedTask = Readonly<{
  taskId: string;
  blockedBy: readonly string[];
  reason: string;
  unblockStrategy?: string;
}>;

export type TraceabilityLink = Readonly<{
  linkId: string;
  sourceId: string;
  targetId: string;
  sourceType: 'requirement' | 'blueprint' | 'decision' | 'task' | 'feature' | 'epic';
  targetType: 'requirement' | 'blueprint' | 'decision' | 'task' | 'feature' | 'epic';
  description: string;
}>;

export type Roadmap = Readonly<{
  schemaVersion: typeof ROADMAP_SCHEMA_VERSION;
  roadmapId: string;
  projectId: string;
  name: string;
  description: string;
  initiatives: readonly ImplementationInitiative[];
  milestones: readonly Milestone[];
  sequencing: Sequencing;
  traceability: readonly TraceabilityLink[];
  validation: RoadmapValidation;
  version: number;
  createdAt: string;
  updatedAt: string;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

export type Milestone = Readonly<{
  milestoneId: string;
  projectId: string;
  name: string;
  description: string;
  targetDate?: string;
  deliverables: readonly string[];
  acceptanceCriteria: readonly AcceptanceCriterion[];
  dependencies: readonly Dependency[];
  definitionOfDone: DefinitionOfDone;
}>;

export type RoadmapValidation = Readonly<{
  validated: boolean;
  missingWork: readonly MissingWorkDetector[];
  warnings: readonly string[];
  errors: readonly string[];
  coverageScore: number;
  dependencyCycles: readonly (readonly string[])[];
}>;

export type MissingWorkDetector = Readonly<{
  type: 'unplanned_requirement' | 'undocumented_assumption' | 'missing_task' | 'orphaned_feature' | 'dependency_gap';
  description: string;
  sourceRef?: string;
  severity: 'high' | 'medium' | 'low';
  recommendation: string;
}>;

const sanitizeSegment = (value: string): string => {
  const normalized = value.trim().toLowerCase().replace(/[^a-z0-9]+/gu, '.').replace(/^\.+|\.+$/gu, '');
  return normalized.length > 0 ? normalized : 'ref';
};

export const deterministicInitiativeId = (projectId: string, name: string): string =>
  `roadmap.initiative.${sanitizeSegment(projectId)}.${sanitizeSegment(name)}`;

export const deterministicEpicId = (projectId: string, initiativeId: string, name: string): string =>
  `roadmap.epic.${sanitizeSegment(projectId)}.${sanitizeSegment(initiativeId)}.${sanitizeSegment(name)}`;

export const deterministicFeatureId = (projectId: string, epicId: string, name: string): string =>
  `roadmap.feature.${sanitizeSegment(projectId)}.${sanitizeSegment(epicId)}.${sanitizeSegment(name)}`;

export const deterministicTaskId = (projectId: string, featureId: string, name: string): string =>
  `roadmap.task.${sanitizeSegment(projectId)}.${sanitizeSegment(featureId)}.${sanitizeSegment(name)}`;

export const deterministicMilestoneId = (projectId: string, name: string): string =>
  `roadmap.milestone.${sanitizeSegment(projectId)}.${sanitizeSegment(name)}`;

export const deterministicRoadmapId = (projectId: string, name: string): string =>
  `roadmap.${sanitizeSegment(projectId)}.${sanitizeSegment(name)}`;
