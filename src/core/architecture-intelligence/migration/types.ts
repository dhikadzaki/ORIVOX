export const MIGRATION_SCHEMA_VERSION = '1.0';

export type MigrationStrategy = 'strangler' | 'parallel_run' | 'replatform' | 'refactor' | 'replace';

export const MIGRATION_STRATEGIES = Object.freeze([
  'strangler', 'parallel_run', 'replatform', 'refactor', 'replace',
] as const satisfies readonly MigrationStrategy[]);

export type CurrentStateArchitecture = Readonly<{
  schemaVersion: typeof MIGRATION_SCHEMA_VERSION;
  architectureId: string;
  projectId: string;
  description: string;
  modules: readonly string[];
  technologies: readonly string[];
  dependencies: readonly string[];
  knownIssues: readonly string[];
  version: number;
  createdAt: string;
  updatedAt: string;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

export type TargetStateArchitecture = Readonly<{
  schemaVersion: typeof MIGRATION_SCHEMA_VERSION;
  targetArchitectureId: string;
  projectId: string;
  description: string;
  desiredModules: readonly string[];
  desiredTechnologies: readonly string[];
  desiredQualities: readonly string[];
  constraints: readonly string[];
  version: number;
  createdAt: string;
  updatedAt: string;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

export type ArchitectureGap = Readonly<{
  gapId: string;
  projectId: string;
  description: string;
  currentStateRef: string;
  targetStateRef: string;
  impact: 'high' | 'medium' | 'low';
  resolutionStrategy?: string;
}>;

export type TransitionState = Readonly<{
  transitionId: string;
  projectId: string;
  name: string;
  description: string;
  sequence: number;
  startState: string;
  endState: string;
  verificationCriteria: readonly string[];
}>;

export type MigrationObjective = Readonly<{
  objectiveId: string;
  projectId: string;
  name: string;
  description: string;
  priority: 'critical' | 'high' | 'medium' | 'low';
  successCriteria: readonly string[];
}>;

export type MigrationConstraint = Readonly<{
  constraintId: string;
  projectId: string;
  type: 'budget' | 'timeline' | 'technology' | 'regulatory' | 'organizational' | 'security' | 'data' | 'compatibility';
  description: string;
  impact: string;
  mitigationStrategy?: string;
}>;

export type MigrationRisk = Readonly<{
  riskId: string;
  projectId: string;
  description: string;
  category: 'technical' | 'operational' | 'schedule' | 'security' | 'data' | 'vendor' | 'compliance';
  likelihood: 'high' | 'medium' | 'low';
  impact: 'high' | 'medium' | 'low';
  mitigation: readonly string[];
  contingency?: string;
}>;

export type MigrationDependency = Readonly<{
  dependencyId: string;
  sourceId: string;
  targetId: string;
  type: 'blocks' | 'requires' | 'triggers' | 'informs';
  description: string;
  critical: boolean;
}>;

export type MigrationWave = Readonly<{
  waveId: string;
  projectId: string;
  name: string;
  sequence: number;
  description: string;
  modules: readonly string[];
  dependencies: readonly string[];
  risks: readonly string[];
  estimatedEffort: string;
  startDate?: string;
  endDate?: string;
}>;

export type MigrationMilestone = Readonly<{
  milestoneId: string;
  projectId: string;
  waveId: string;
  name: string;
  description: string;
  dueDate?: string;
  completionCriteria: readonly string[];
  validationCheckpoints: readonly string[];
}>;

export type RollbackPoint = Readonly<{
  rollbackPointId: string;
  waveId: string;
  description: string;
  trigger: string;
  rollbackProcedure: string;
  verificationCriteria: readonly string[];
  dataIntegrityCheck: string;
}>;

export type DataMigration = Readonly<{
  dataMigrationId: string;
  projectId: string;
  waveId: string;
  source: string;
  target: string;
  entities: readonly string[];
  volume: string;
  strategy: 'big_bang' | 'trickle' | 'etl' | 'replica';
  verificationQuery?: string;
  rollbackProcedure?: string;
}>;

export type CompatibilityWindow = Readonly<{
  windowId: string;
  projectId: string;
  description: string;
  startDate: string;
  endDate: string;
  requirements: readonly string[];
  risks: readonly string[];
}>;

export type CutoverPlan = Readonly<{
  cutoverPlanId: string;
  projectId: string;
  waveId: string;
  steps: readonly string[];
  validationSteps: readonly string[];
  rollbackSteps: readonly string[];
  estimatedDuration: string;
  scheduledDate?: string;
  approvalRequired: boolean;
}>;

export type ValidationCheckpoint = Readonly<{
  checkpointId: string;
  projectId: string;
  waveId: string;
  name: string;
  description: string;
  criteria: readonly string[];
  verificationMethod: 'automated_test' | 'manual_review' | 'monitoring' | 'load_test' | 'security_scan';
  severity: 'critical' | 'high' | 'medium' | 'low';
}>;

export type MigrationReadiness = Readonly<{
  readinessId: string;
  projectId: string;
  waveId: string;
  overallScore: number;
  categories: Readonly<Record<string, number>>;
  blockers: readonly string[];
  recommendations: readonly string[];
  assessedAt: string;
}>;

export type IrreversibleStep = Readonly<{
  stepId: string;
  waveId: string;
  description: string;
  impact: string;
  validationRequired: boolean;
  approvalRequired: boolean;
  rollbackPossible: boolean;
  rollbackProcedure?: string;
}>;

export type ApprovalStep = Readonly<{
  approvalStepId: string;
  waveId: string;
  stepId: string;
  requiredApprovers: readonly string[];
  description: string;
  status: 'pending' | 'approved' | 'rejected';
  approvedBy?: string;
  approvedAt?: string;
  comments?: string;
}>;

export type MigrationSimulationInput = Readonly<{
  projectId: string;
  currentArchitecture: CurrentStateArchitecture;
  targetArchitecture: TargetStateArchitecture;
  strategy: MigrationStrategy;
  waves: readonly MigrationWave[];
  constraints: readonly MigrationConstraint[];
  risks: readonly MigrationRisk[];
  dependencies: readonly MigrationDependency[];
  dataMigrations: readonly DataMigration[];
}>;

const sanitizeSegment = (value: string): string => {
  const normalized = value.trim().toLowerCase().replace(/[^a-z0-9]+/gu, '.').replace(/^\.+|\.+$/gu, '');
  return normalized.length > 0 ? normalized : 'ref';
};

export const deterministicMigrationWaveId = (projectId: string, sequence: number): string =>
  `migration.wave.${sanitizeSegment(projectId)}.${sequence.toString().padStart(3, '0')}`;

export const deterministicMigrationMilestoneId = (projectId: string, waveId: string, index: number): string =>
  `migration.milestone.${sanitizeSegment(projectId)}.${sanitizeSegment(waveId)}.${index.toString().padStart(3, '0')}`;

export const deterministicRollbackPointId = (projectId: string, waveId: string, index: number): string =>
  `migration.rollback.${sanitizeSegment(projectId)}.${sanitizeSegment(waveId)}.${index.toString().padStart(3, '0')}`;

export const deterministicDataMigrationId = (projectId: string, index: number): string =>
  `migration.data.${sanitizeSegment(projectId)}.${index.toString().padStart(3, '0')}`;

export const deterministicGapId = (projectId: string, index: number): string =>
  `migration.gap.${sanitizeSegment(projectId)}.${index.toString().padStart(3, '0')}`;

export const deterministicReadinessId = (projectId: string, waveId: string): string =>
  `migration.readiness.${sanitizeSegment(projectId)}.${sanitizeSegment(waveId)}`;

export const deterministicCutoverPlanId = (projectId: string, waveId: string): string =>
  `migration.cutover.${sanitizeSegment(projectId)}.${sanitizeSegment(waveId)}`;
