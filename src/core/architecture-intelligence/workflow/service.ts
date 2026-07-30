import type { ArchitectureWorkflow, WorkflowStage, WorkflowStatus, StageRetryPolicy } from './types.js';
import { WORKFLOW_SCHEMA_VERSION, deterministicWorkflowId, deterministicStageId, createDefaultRetryPolicy, createEmptyProgress } from './types.js';

export interface ArchitectureWorkflowRepository {
  saveWorkflow(workflow: ArchitectureWorkflow): Promise<void>;
  loadWorkflow(workflowId: string): Promise<ArchitectureWorkflow | null>;
  listWorkflows(projectId: string): Promise<readonly ArchitectureWorkflow[]>;
}

export type CreateWorkflowInput = Readonly<{
  projectId: string;
  version?: number;
  stages?: readonly CreateStageInput[];
  timestamp?: string;
}>;

export type CreateStageInput = Readonly<{
  name: string;
  input?: Readonly<Record<string, unknown>>;
  precondition?: string;
  completionCondition?: string;
  failureCondition?: string;
  retryPolicy?: StageRetryPolicy;
  requiresHumanReview?: boolean;
  requiresApproval?: boolean;
  isAutomatic?: boolean;
  isOptional?: boolean;
}>;

export interface ArchitectureWorkflowService {
  createWorkflow(input: CreateWorkflowInput): Promise<ArchitectureWorkflow>;
  getWorkflow(workflowId: string): Promise<ArchitectureWorkflow | null>;
  updateStatus(workflowId: string, status: WorkflowStatus): Promise<ArchitectureWorkflow>;
  listWorkflows(projectId: string): Promise<readonly ArchitectureWorkflow[]>;
}

export const createArchitectureWorkflowService = (
  repo: ArchitectureWorkflowRepository,
): ArchitectureWorkflowService => {
  const createWorkflow = async (input: CreateWorkflowInput): Promise<ArchitectureWorkflow> => {
    const timestamp = input.timestamp ?? new Date().toISOString();
    const workflowId = deterministicWorkflowId(input.projectId, 1);
    const stages: readonly WorkflowStage[] = (input.stages ?? []).map((s) => {
      const stageId = deterministicStageId(workflowId, s.name);
      const stage: WorkflowStage = Object.freeze({
        stageId,
        name: s.name.trim(),
        input: Object.freeze({ ...(s.input ?? {}) }),
        output: Object.freeze({}),
        precondition: s.precondition ?? '',
        completionCondition: s.completionCondition ?? '',
        failureCondition: s.failureCondition ?? '',
        retryPolicy: s.retryPolicy ?? createDefaultRetryPolicy(),
        requiresHumanReview: s.requiresHumanReview ?? false,
        requiresApproval: s.requiresApproval ?? false,
        isAutomatic: s.isAutomatic ?? true,
        isOptional: s.isOptional ?? false,
        status: 'pending',
        startedAt: undefined,
        completedAt: undefined,
      });
      return stage;
    });
    const workflow: ArchitectureWorkflow = Object.freeze({
      schemaVersion: WORKFLOW_SCHEMA_VERSION,
      workflowId,
      projectId: input.projectId,
      version: input.version ?? 1,
      stages,
      status: 'draft',
      branches: Object.freeze([]),
      replans: Object.freeze([]),
      rollbacks: Object.freeze([]),
      compensations: Object.freeze([]),
      progress: createEmptyProgress(),
      artifactLineages: Object.freeze([]),
      maxIterations: Object.freeze([]),
      stopConditions: Object.freeze([]),
      skippedStageEvidence: Object.freeze([]),
      createdAt: timestamp,
      updatedAt: timestamp,
      metadata: Object.freeze({}),
    });
    await repo.saveWorkflow(workflow);
    return workflow;
  };

  const getWorkflow = async (workflowId: string): Promise<ArchitectureWorkflow | null> => {
    return repo.loadWorkflow(workflowId);
  };

  const updateStatus = async (workflowId: string, status: WorkflowStatus): Promise<ArchitectureWorkflow> => {
    const existing = await repo.loadWorkflow(workflowId);
    if (!existing) throw new Error(`Workflow not found: ${workflowId}`);
    const updated: ArchitectureWorkflow = Object.freeze({ ...existing, status, updatedAt: new Date().toISOString() });
    await repo.saveWorkflow(updated);
    return updated;
  };

  const listWorkflows = async (projectId: string): Promise<readonly ArchitectureWorkflow[]> => {
    return repo.listWorkflows(projectId);
  };

  return Object.freeze({ createWorkflow, getWorkflow, updateStatus, listWorkflows }) satisfies ArchitectureWorkflowService;
};
