import type { EngineeringMetadata, EngineeringPlanId, EngineeringTaskId, ChangeRiskLevel } from '../models.js';
import { ENGINEERING_SCHEMA_VERSION } from '../models.js';

export type TaskCategory =
  | 'inspection'
  | 'design'
  | 'implementation'
  | 'testing'
  | 'review'
  | 'security'
  | 'migration'
  | 'deployment'
  | 'documentation'
  | 'verification';

export const TASK_CATEGORIES = Object.freeze([
  'inspection', 'design', 'implementation', 'testing', 'review',
  'security', 'migration', 'deployment', 'documentation', 'verification',
] as const satisfies readonly TaskCategory[]);

export type TaskRequirementLevel = 'optional' | 'recommended' | 'required';

export type TaskDependency = Readonly<{
  taskId: EngineeringTaskId;
  type: 'blocks' | 'depends_on';
}>;

export type TaskPrecondition = Readonly<{
  description: string;
  required: boolean;
}>;

export type TaskCompletionCondition = Readonly<{
  description: string;
  verificationMethod: string;
}>;

export type TaskVerificationRequirement = Readonly<{
  type: 'test' | 'review' | 'security' | 'build' | 'manual';
  description: string;
}>;

export type EngineeringTask = Readonly<{
  schemaVersion: typeof ENGINEERING_SCHEMA_VERSION;
  taskId: EngineeringTaskId;
  name: string;
  description: string;
  category: TaskCategory;
  order: number;
  risk: ChangeRiskLevel;
  dependencies: readonly TaskDependency[];
  preconditions: readonly TaskPrecondition[];
  completionConditions: readonly TaskCompletionCondition[];
  verificationRequirements: readonly TaskVerificationRequirement[];
  requiredCapabilities: readonly string[];
  approvalLevel: ChangeRiskLevel;
  workspaceScope?: readonly string[];
  budgetTokens?: number;
  timeoutMs?: number;
  maxRetries: number;
  retryCount: number;
  rollbackTaskId?: EngineeringTaskId;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'skipped' | 'blocked';
  createdAt: string;
  updatedAt: string;
  metadata: EngineeringMetadata;
}>;

export type EngineeringPlan = Readonly<{
  schemaVersion: typeof ENGINEERING_SCHEMA_VERSION;
  planId: EngineeringPlanId;
  specificationId: string;
  name: string;
  version: number;
  tasks: readonly EngineeringTask[];
  criticalPath: readonly EngineeringTaskId[];
  parallelGroups: readonly (readonly EngineeringTaskId[])[];
  totalEstimatedTokens: number;
  maxRetriesPerTask: number;
  createdAt: string;
  updatedAt: string;
  metadata: EngineeringMetadata;
}>;

export const createPlanId = (id?: string): EngineeringPlanId =>
  id ?? `eng-plan-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export const createTaskId = (id?: string): EngineeringTaskId =>
  id ?? `eng-task-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
