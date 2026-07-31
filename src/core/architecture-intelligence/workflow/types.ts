export const WORKFLOW_SCHEMA_VERSION = '1.0';

export type StageStatus =
  | 'pending' | 'running' | 'completed' | 'failed' | 'skipped' | 'paused' | 'waiting_review' | 'waiting_approval';
export type WorkflowStatus =
  | 'draft' | 'active' | 'paused' | 'completed' | 'failed' | 'rolled_back' | 'cancelled';

export const STAGE_STATUSES = Object.freeze([
  'pending', 'running', 'completed', 'failed', 'skipped', 'paused', 'waiting_review', 'waiting_approval',
] as const satisfies readonly StageStatus[]);

export const WORKFLOW_STATUSES = Object.freeze([
  'draft', 'active', 'paused', 'completed', 'failed', 'rolled_back', 'cancelled',
] as const satisfies readonly WorkflowStatus[]);

export const isStageStatus = (value: unknown): value is StageStatus =>
  typeof value === 'string' && STAGE_STATUSES.includes(value as StageStatus);

export const isWorkflowStatus = (value: unknown): value is WorkflowStatus =>
  typeof value === 'string' && WORKFLOW_STATUSES.includes(value as WorkflowStatus);

export type StageRetryPolicy = Readonly<{
  maxAttempts: number;
  delayMs: number;
  backoffMultiplier: number;
  maxDelayMs: number;
  retryableErrors: readonly string[];
}>;

export type HumanReviewPoint = Readonly<{
  stageId: string;
  humanReviewerId?: string;
  reviewedAt?: string;
  reviewNotes?: string;
  approved: boolean;
}>;

export type ApprovalPoint = Readonly<{
  stageId: string;
  approverId?: string;
  approvedAt?: string;
  approvalNotes?: string;
  approved: boolean;
}>;

export type WorkflowPause = Readonly<{
  pausedAt: string;
  pausedBy: string;
  reason: string;
  resumeAt?: string;
}>;

export type WorkflowResume = Readonly<{
  resumedAt: string;
  resumedBy: string;
}>;

export type WorkflowBranch = Readonly<{
  branchId: string;
  sourceStageId: string;
  targetStageId: string;
  condition: string;
  label?: string;
}>;

export type WorkflowReplan = Readonly<{
  replannedAt: string;
  replannedBy: string;
  reason: string;
  previousStages: readonly string[];
  newStages: readonly string[];
}>;

export type WorkflowRollback = Readonly<{
  rolledBackAt: string;
  rolledBackBy: string;
  reason: string;
  targetStageId: string;
  affectedStageIds: readonly string[];
}>;

export type WorkflowCompensation = Readonly<{
  compensationId: string;
  failedStageId: string;
  compensationAction: string;
  status: 'pending' | 'executing' | 'completed' | 'failed';
  executedAt?: string;
}>;

export type WorkflowProgress = Readonly<{
  totalStages: number;
  completedStages: number;
  failedStages: number;
  skippedStages: number;
  pausedStages: number;
  percentage: number;
}>;

export type ArtifactLineage = Readonly<{
  artifactId: string;
  producedByStageId: string;
  consumedByStageIds: readonly string[];
  version: number;
}>;

export type BudgetEnforcement = Readonly<{
  budgetId: string;
  maxTokens?: number;
  maxCost?: number;
  maxDurationMs?: number;
  currentTokens: number;
  currentCost: number;
  currentDurationMs: number;
}>;

export type MaxIteration = Readonly<{
  stageId: string;
  maxIterations: number;
  currentIterations: number;
}>;

export type StopCondition = Readonly<{
  conditionId: string;
  description: string;
  expression: string;
  triggered: boolean;
  triggeredAt?: string;
}>;

export type SkippedStageEvidence = Readonly<{
  stageId: string;
  reason: string;
  justification: string;
  skippedAt: string;
  skippedBy: string;
}>;

export type WorkflowStage = Readonly<{
  stageId: string;
  name: string;
  input: Readonly<Record<string, unknown>>;
  output: Readonly<Record<string, unknown>>;
  precondition: string;
  completionCondition: string;
  failureCondition: string;
  retryPolicy: StageRetryPolicy;
  requiresHumanReview: boolean;
  requiresApproval: boolean;
  isAutomatic: boolean;
  isOptional: boolean;
  status: StageStatus;
  humanReviewPoint?: HumanReviewPoint;
  approvalPoint?: ApprovalPoint;
  startedAt?: string;
  completedAt?: string;
}>;

export type ArchitectureWorkflow = Readonly<{
  schemaVersion: typeof WORKFLOW_SCHEMA_VERSION;
  workflowId: string;
  projectId: string;
  version: number;
  stages: readonly WorkflowStage[];
  status: WorkflowStatus;
  pause?: WorkflowPause;
  resume?: WorkflowResume;
  branches: readonly WorkflowBranch[];
  replans: readonly WorkflowReplan[];
  rollbacks: readonly WorkflowRollback[];
  compensations: readonly WorkflowCompensation[];
  progress: WorkflowProgress;
  artifactLineages: readonly ArtifactLineage[];
  budgetEnforcement?: BudgetEnforcement;
  maxIterations: readonly MaxIteration[];
  stopConditions: readonly StopCondition[];
  skippedStageEvidence: readonly SkippedStageEvidence[];
  createdAt: string;
  updatedAt: string;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

const sanitizeSegment = (value: string): string => {
  const normalized = value.trim().toLowerCase().replace(/[^a-z0-9]+/gu, '.').replace(/^\.+|\.+$/gu, '');
  return normalized.length > 0 ? normalized : 'ref';
};

export const deterministicWorkflowId = (projectId: string, index: number): string =>
  `workflow.${sanitizeSegment(projectId)}.${index.toString().padStart(3, '0')}`;

export const deterministicStageId = (workflowId: string, name: string): string =>
  `stage.${sanitizeSegment(workflowId)}.${sanitizeSegment(name)}`;

export const deterministicBranchId = (workflowId: string, index: number): string =>
  `branch.${sanitizeSegment(workflowId)}.${index.toString().padStart(3, '0')}`;

export const deterministicCompensationId = (workflowId: string, index: number): string =>
  `compensation.${sanitizeSegment(workflowId)}.${index.toString().padStart(3, '0')}`;

export const createDefaultRetryPolicy = (): StageRetryPolicy =>
  Object.freeze({ maxAttempts: 3, delayMs: 1000, backoffMultiplier: 2, maxDelayMs: 30000, retryableErrors: Object.freeze([]) });

export const createEmptyProgress = (): WorkflowProgress =>
  Object.freeze({ totalStages: 0, completedStages: 0, failedStages: 0, skippedStages: 0, pausedStages: 0, percentage: 0 });
