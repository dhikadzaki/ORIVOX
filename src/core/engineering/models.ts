export const ENGINEERING_SCHEMA_VERSION = '1.0';

export type EngineeringProjectStatus =
  | 'draft'
  | 'active'
  | 'paused'
  | 'completed'
  | 'cancelled'
  | 'failed';

export const ENGINEERING_PROJECT_STATUSES = Object.freeze([
  'draft', 'active', 'paused', 'completed', 'cancelled', 'failed',
] as const satisfies readonly EngineeringProjectStatus[]);

export const isEngineeringProjectStatus = (value: unknown): value is EngineeringProjectStatus =>
  typeof value === 'string' && ENGINEERING_PROJECT_STATUSES.includes(value as EngineeringProjectStatus);

export type EngineeringRunStatus =
  | 'pending'
  | 'inspecting'
  | 'planning'
  | 'executing'
  | 'reviewing'
  | 'verifying'
  | 'completed'
  | 'failed'
  | 'cancelled'
  | 'rollback';

export const ENGINEERING_RUN_STATUSES = Object.freeze([
  'pending', 'inspecting', 'planning', 'executing', 'reviewing', 'verifying',
  'completed', 'failed', 'cancelled', 'rollback',
] as const satisfies readonly EngineeringRunStatus[]);

export const isEngineeringRunStatus = (value: unknown): value is EngineeringRunStatus =>
  typeof value === 'string' && ENGINEERING_RUN_STATUSES.includes(value as EngineeringRunStatus);

export type EngineeringPhaseStatus =
  | 'not_started'
  | 'inspecting'
  | 'gap_analysis'
  | 'designing'
  | 'implementing'
  | 'integrating'
  | 'testing'
  | 'fixing'
  | 'documenting'
  | 'verifying'
  | 'verified'
  | 'blocked'
  | 'deferred';

export const ENGINEERING_PHASE_STATUSES = Object.freeze([
  'not_started', 'inspecting', 'gap_analysis', 'designing', 'implementing',
  'integrating', 'testing', 'fixing', 'documenting', 'verifying', 'verified',
  'blocked', 'deferred',
] as const satisfies readonly EngineeringPhaseStatus[]);

export const isEngineeringPhaseStatus = (value: unknown): value is EngineeringPhaseStatus =>
  typeof value === 'string' && ENGINEERING_PHASE_STATUSES.includes(value as EngineeringPhaseStatus);

export type EngineeringTaskStatus =
  | 'not_started'
  | 'inspected'
  | 'designed'
  | 'implemented'
  | 'integrated'
  | 'tested'
  | 'verified'
  | 'blocked'
  | 'deferred'
  | 'not_applicable';

export const ENGINEERING_TASK_STATUSES = Object.freeze([
  'not_started', 'inspected', 'designed', 'implemented', 'integrated',
  'tested', 'verified', 'blocked', 'deferred', 'not_applicable',
] as const satisfies readonly EngineeringTaskStatus[]);

export const isEngineeringTaskStatus = (value: unknown): value is EngineeringTaskStatus =>
  typeof value === 'string' && ENGINEERING_TASK_STATUSES.includes(value as EngineeringTaskStatus);

export type ChangeRiskLevel =
  | 'E0_observe'
  | 'E1_analyze'
  | 'E2_generate_candidate'
  | 'E3_reversible_workspace_change'
  | 'E4_repository_change'
  | 'E5_schema_or_infrastructure_change'
  | 'E6_external_or_release_action'
  | 'E7_destructive_or_production_critical';

export const CHANGE_RISK_LEVELS = Object.freeze([
  'E0_observe', 'E1_analyze', 'E2_generate_candidate', 'E3_reversible_workspace_change',
  'E4_repository_change', 'E5_schema_or_infrastructure_change',
  'E6_external_or_release_action', 'E7_destructive_or_production_critical',
] as const satisfies readonly ChangeRiskLevel[]);

export type EngineeringArtifactKind =
  | 'engineering_project'
  | 'engineering_run'
  | 'engineering_specification'
  | 'engineering_plan'
  | 'engineering_task'
  | 'change_proposal'
  | 'change_set'
  | 'patch_candidate'
  | 'patch_result'
  | 'build_result'
  | 'test_plan'
  | 'test_result'
  | 'review_result'
  | 'security_finding'
  | 'migration_artifact'
  | 'release_candidate'
  | 'deployment_verification'
  | 'rollback_plan'
  | 'engineering_report';

export const ENGINEERING_ARTIFACT_KINDS = Object.freeze([
  'engineering_project', 'engineering_run', 'engineering_specification',
  'engineering_plan', 'engineering_task', 'change_proposal', 'change_set',
  'patch_candidate', 'patch_result', 'build_result', 'test_plan',
  'test_result', 'review_result', 'security_finding', 'migration_artifact',
  'release_candidate', 'deployment_verification', 'rollback_plan',
  'engineering_report',
] as const satisfies readonly EngineeringArtifactKind[]);

export type EngineeringProjectId = string;
export type EngineeringRunId = string;
export type EngineeringSpecificationId = string;
export type EngineeringPlanId = string;
export type EngineeringTaskId = string;
export type EngineeringArtifactId = string;
export type ChangeProposalId = string;
export type ChangeSetId = string;
export type ReleaseCandidateId = string;

export type EngineeringMetadataValue = string | number | boolean | null;
export type EngineeringMetadata = Readonly<Record<string, EngineeringMetadataValue>>;

export const createEngineeringMetadata = (metadata: EngineeringMetadata = Object.freeze({})): EngineeringMetadata =>
  Object.freeze({ ...metadata });

export const isEngineeringMetadata = (value: unknown): value is EngineeringMetadata => {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  return Object.entries(value as Readonly<Record<string, unknown>>).every(([key, nested]) =>
    key.trim().length > 0 && (nested === null || typeof nested === 'string' ||
      typeof nested === 'boolean' || (typeof nested === 'number' && Number.isFinite(nested)))
  );
};

export type ArchitectureArtifactReference = Readonly<{
  projectId: string;
  artifactId: string;
  artifactType: string;
  version: number;
}>;

export type RepositorySnapshotReference = Readonly<{
  branch: string;
  commitHash: string;
  snapshotId: string;
  checksum: string;
  timestamp: string;
}>;

export type EngineeringProject = Readonly<{
  schemaVersion: typeof ENGINEERING_SCHEMA_VERSION;
  projectId: EngineeringProjectId;
  name: string;
  description: string;
  status: EngineeringProjectStatus;
  version: number;
  architectureProjectId?: string;
  architectureArtifactRefs: readonly ArchitectureArtifactReference[];
  sessionId?: string;
  executionId?: string;
  tags: readonly string[];
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
  metadata: EngineeringMetadata;
}>;

export type EngineeringRun = Readonly<{
  schemaVersion: typeof ENGINEERING_SCHEMA_VERSION;
  runId: EngineeringRunId;
  projectId: EngineeringProjectId;
  specificationId?: EngineeringSpecificationId;
  planId?: EngineeringPlanId;
  phaseId: string;
  status: EngineeringRunStatus;
  version: number;
  architectureArtifactRefs: readonly ArchitectureArtifactReference[];
  repositorySnapshot?: RepositorySnapshotReference;
  workspaceId?: string;
  sessionId?: string;
  executionId?: string;
  goal: string;
  riskLevel: ChangeRiskLevel;
  requiresApproval: boolean;
  approvalId?: string;
  taskIds: readonly EngineeringTaskId[];
  completedTaskIds: readonly EngineeringTaskId[];
  failedTaskIds: readonly EngineeringTaskId[];
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
  metadata: EngineeringMetadata;
}>;

export type EngineeringArtifact = Readonly<{
  schemaVersion: typeof ENGINEERING_SCHEMA_VERSION;
  artifactId: EngineeringArtifactId;
  projectId: EngineeringProjectId;
  runId?: EngineeringRunId;
  kind: EngineeringArtifactKind;
  version: number;
  provenance: string;
  source: string;
  checksum: string;
  createdAt: string;
  updatedAt: string;
  metadata: EngineeringMetadata;
}>;

export type EngineeringExecutionCandidate = Readonly<{
  goal: string;
  blueprintComponents: readonly string[];
  requiredArchitectureArtifacts: readonly ArchitectureArtifactReference[];
  requiredCapabilities: readonly string[];
  riskLevel: ChangeRiskLevel;
  estimatedTasks: number;
  requiresApproval: boolean;
  metadata: EngineeringMetadata;
}>;

export const createEngineeringProjectId = (projectId?: string): EngineeringProjectId =>
  projectId ?? `eng-project-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export const createEngineeringRunId = (runId?: string): EngineeringRunId =>
  runId ?? `eng-run-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export const createEngineeringArtifactId = (artifactId?: string): EngineeringArtifactId =>
  artifactId ?? `eng-artifact-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export const createArchitectureArtifactRef = (ref: ArchitectureArtifactReference): ArchitectureArtifactReference =>
  Object.freeze({ ...ref });

export const createRepositorySnapshotRef = (ref: RepositorySnapshotReference): RepositorySnapshotReference =>
  Object.freeze({ ...ref });
