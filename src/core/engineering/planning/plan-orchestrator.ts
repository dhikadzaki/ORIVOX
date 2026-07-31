import { ENGINEERING_SCHEMA_VERSION, createEngineeringMetadata, type EngineeringTaskId } from '../models.js';
import type { ChangeRiskLevel } from '../models.js';
import { type EngineeringPlan, type EngineeringTask, type TaskCategory, createPlanId, createTaskId } from './plan-models.js';
import type { EngineeringResult } from '../errors.js';
import { createEngineeringResult, createEngineeringErrorResult, createEngineeringError } from '../errors.js';

export type CreateTaskInput = Readonly<{
  name: string;
  description: string;
  category: TaskCategory;
  order: number;
  risk?: ChangeRiskLevel;
  dependencies?: readonly { taskId: string; type: 'blocks' | 'depends_on' }[];
  preconditions?: readonly { description: string; required: boolean }[];
  completionConditions?: readonly { description: string; verificationMethod: string }[];
  verificationRequirements?: readonly { type: 'test' | 'review' | 'security' | 'build' | 'manual'; description: string }[];
  requiredCapabilities?: readonly string[];
  approvalLevel?: ChangeRiskLevel;
  workspaceScope?: readonly string[];
  budgetTokens?: number;
  timeoutMs?: number;
  maxRetries?: number;
  rollbackTaskId?: string;
  metadata?: Record<string, string | number | boolean | null>;
}>;

export type CreatePlanInput = Readonly<{
  specificationId: string;
  name: string;
  tasks: readonly CreateTaskInput[];
  metadata?: Record<string, string | number | boolean | null>;
  timestamp?: string;
}>;

export type PlanOrchestrator = Readonly<{
  createPlan(input: CreatePlanInput): EngineeringResult<EngineeringPlan>;
  compileExecutionOrder(plan: EngineeringPlan): EngineeringResult<readonly EngineeringTaskId[]>;
  detectCycles(plan: EngineeringPlan): EngineeringResult<readonly string[]>;
  detectMissingDependencies(plan: EngineeringPlan): EngineeringResult<readonly string[]>;
  identifyCriticalPath(plan: EngineeringPlan): EngineeringResult<readonly EngineeringTaskId[]>;
  identifyParallelGroups(plan: EngineeringPlan): EngineeringResult<readonly (readonly EngineeringTaskId[])[]>;
  replan(plan: EngineeringPlan, updatedTasks: readonly EngineeringTask[]): EngineeringResult<EngineeringPlan>;
}>;

const taskFromInput = (input: CreateTaskInput, _index: number): EngineeringTask => {
  const taskId = createTaskId();
  return Object.freeze({
    schemaVersion: ENGINEERING_SCHEMA_VERSION,
    taskId,
    name: input.name,
    description: input.description,
    category: input.category,
    order: input.order,
    risk: input.risk ?? 'E1_analyze',
    dependencies: input.dependencies ? Object.freeze(input.dependencies.map(d => Object.freeze({ ...d }))) : Object.freeze([]),
    preconditions: input.preconditions ? Object.freeze(input.preconditions.map(p => Object.freeze({ ...p }))) : Object.freeze([]),
    completionConditions: input.completionConditions ? Object.freeze(input.completionConditions.map(c => Object.freeze({ ...c }))) : Object.freeze([]),
    verificationRequirements: input.verificationRequirements ? Object.freeze(input.verificationRequirements.map(v => Object.freeze({ ...v }))) : Object.freeze([]),
    requiredCapabilities: input.requiredCapabilities ? Object.freeze([...input.requiredCapabilities]) : Object.freeze([]),
    approvalLevel: input.approvalLevel ?? input.risk ?? 'E1_analyze',
    workspaceScope: input.workspaceScope ? Object.freeze([...input.workspaceScope]) : undefined,
    budgetTokens: input.budgetTokens,
    timeoutMs: input.timeoutMs,
    maxRetries: input.maxRetries ?? 0,
    retryCount: 0,
    rollbackTaskId: input.rollbackTaskId,
    status: 'pending',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    metadata: input.metadata ? createEngineeringMetadata(input.metadata as Record<string, string | number | boolean | null>) : createEngineeringMetadata(),
  });
};

export const createPlanOrchestrator = (): PlanOrchestrator => {
  const createPlan = (input: CreatePlanInput): EngineeringResult<EngineeringPlan> => {
    const timestamp = input.timestamp ?? new Date().toISOString();

    if (!input.specificationId) {
      return createEngineeringErrorResult(
        createEngineeringError('ENGINEERING_PLAN_INVALID', 'Specification ID is required', undefined, 'PlanOrchestrator'),
      );
    }

    if (input.tasks.length === 0) {
      return createEngineeringErrorResult(
        createEngineeringError('ENGINEERING_PLAN_INVALID', 'Plan must have at least one task', undefined, 'PlanOrchestrator'),
      );
    }

    const tasks: EngineeringTask[] = input.tasks.map((t, i) => taskFromInput(t, i));
    const frozenTasks = Object.freeze(tasks);

    const cycleCheck = detectCyclesInternal(frozenTasks);
    if (!cycleCheck.ok || (cycleCheck.value && cycleCheck.value.length > 0)) {
      return createEngineeringErrorResult(
        createEngineeringError('ENGINEERING_PLAN_INVALID', `Plan has dependency cycles: ${(cycleCheck.value ?? []).join(', ')}`, undefined, 'PlanOrchestrator'),
      );
    }

    const criticalPath = identifyCriticalPathInternal(frozenTasks);
    const parallelGroups = identifyParallelGroupsInternal(frozenTasks);

    const plan: EngineeringPlan = Object.freeze({
      schemaVersion: ENGINEERING_SCHEMA_VERSION,
      planId: createPlanId(),
      specificationId: input.specificationId,
      name: input.name,
      version: 1,
      tasks: frozenTasks,
      criticalPath,
      parallelGroups,
      totalEstimatedTokens: tasks.reduce((sum, t) => sum + (t.budgetTokens ?? 0), 0),
      maxRetriesPerTask: Math.max(...tasks.map(t => t.maxRetries), 0),
      createdAt: timestamp,
      updatedAt: timestamp,
      metadata: input.metadata ? createEngineeringMetadata(input.metadata as Record<string, string | number | boolean | null>) : createEngineeringMetadata(),
    });

    return createEngineeringResult(plan);
  };

  const compileExecutionOrder = (plan: EngineeringPlan): EngineeringResult<readonly EngineeringTaskId[]> => {
    const sorted = topologicalSort(plan.tasks);
    if ('error' in sorted) {
      return createEngineeringErrorResult(
        createEngineeringError('ENGINEERING_PLAN_INVALID', sorted.error, undefined, 'PlanOrchestrator'),
      );
    }
    return createEngineeringResult(Object.freeze(sorted));
  };

  const detectCycles = (plan: EngineeringPlan): EngineeringResult<readonly string[]> => {
    return detectCyclesInternal(plan.tasks);
  };

  const detectMissingDependencies = (plan: EngineeringPlan): EngineeringResult<readonly string[]> => {
    const findings: string[] = [];
    const taskIds = new Set(plan.tasks.map(t => t.taskId));

    for (const task of plan.tasks) {
      for (const dep of task.dependencies) {
        if (!taskIds.has(dep.taskId)) {
          findings.push(`Task "${task.name}" depends on missing task: ${dep.taskId}`);
        }
      }
    }

    return createEngineeringResult(Object.freeze(findings));
  };

  const identifyCriticalPath = (plan: EngineeringPlan): EngineeringResult<readonly EngineeringTaskId[]> => {
    return createEngineeringResult(identifyCriticalPathInternal(plan.tasks));
  };

  const identifyParallelGroups = (plan: EngineeringPlan): EngineeringResult<readonly (readonly EngineeringTaskId[])[]> => {
    return createEngineeringResult(identifyParallelGroupsInternal(plan.tasks));
  };

  const replan = (plan: EngineeringPlan, updatedTasks: readonly EngineeringTask[]): EngineeringResult<EngineeringPlan> => {
    const cycleCheck = detectCyclesInternal(updatedTasks);
    if (!cycleCheck.ok || (cycleCheck.value && cycleCheck.value.length > 0)) {
      return createEngineeringErrorResult(
        createEngineeringError('ENGINEERING_PLAN_INVALID', `Replan has dependency cycles: ${(cycleCheck.value ?? []).join(', ')}`, undefined, 'PlanOrchestrator'),
      );
    }

    const criticalPath = identifyCriticalPathInternal(updatedTasks);
    const parallelGroups = identifyParallelGroupsInternal(updatedTasks);

    const updated: EngineeringPlan = Object.freeze({
      ...plan,
      tasks: Object.freeze(updatedTasks),
      criticalPath,
      parallelGroups,
      version: plan.version + 1,
      totalEstimatedTokens: updatedTasks.reduce((sum, t) => sum + (t.budgetTokens ?? 0), 0),
      updatedAt: new Date().toISOString(),
    });

    return createEngineeringResult(updated);
  };

  return Object.freeze({
    createPlan,
    compileExecutionOrder,
    detectCycles,
    detectMissingDependencies,
    identifyCriticalPath,
    identifyParallelGroups,
    replan,
  });
};

function detectCyclesInternal(tasks: readonly EngineeringTask[]): EngineeringResult<readonly string[]> {
  const adj = new Map<string, string[]>();

  for (const task of tasks) {
    adj.set(task.taskId, task.dependencies.filter(d => d.type === 'depends_on').map(d => d.taskId));
  }

  const visited = new Set<string>();
  const inStack = new Set<string>();
  const cycles: string[] = [];

  function dfs(node: string): boolean {
    visited.add(node);
    inStack.add(node);
    const neighbors = adj.get(node) ?? [];
    for (const neighbor of neighbors) {
      if (!visited.has(neighbor)) {
        if (dfs(neighbor)) return true;
      } else if (inStack.has(neighbor)) {
        cycles.push(`Cycle detected: ${node} -> ${neighbor}`);
        return true;
      }
    }
    inStack.delete(node);
    return false;
  }

  for (const task of tasks) {
    if (!visited.has(task.taskId)) {
      dfs(task.taskId);
    }
  }

  return createEngineeringResult(Object.freeze(cycles));
}

function topologicalSort(tasks: readonly EngineeringTask[]): readonly EngineeringTaskId[] | { error: string } {
  const adj = new Map<string, string[]>();
  const inDegree = new Map<string, number>();
  const taskMap = new Map(tasks.map(t => [t.taskId, t]));

  for (const task of tasks) {
    adj.set(task.taskId, []);
    inDegree.set(task.taskId, 0);
  }

  for (const task of tasks) {
    for (const dep of task.dependencies) {
      if (dep.type === 'depends_on' && taskMap.has(dep.taskId)) {
        adj.get(dep.taskId)!.push(task.taskId);
        inDegree.set(task.taskId, (inDegree.get(task.taskId) ?? 0) + 1);
      }
    }
  }

  const queue: string[] = [];
  for (const [node, degree] of inDegree) {
    if (degree === 0) queue.push(node);
  }

  const result: string[] = [];
  while (queue.length > 0) {
    const node = queue.shift()!;
    result.push(node);
    for (const neighbor of adj.get(node) ?? []) {
      const newDegree = (inDegree.get(neighbor) ?? 1) - 1;
      inDegree.set(neighbor, newDegree);
      if (newDegree === 0) queue.push(neighbor);
    }
  }

  if (result.length !== tasks.length) {
    return { error: 'Topological sort failed: cycle detected or disconnected graph' };
  }

  return Object.freeze(result);
}

function identifyCriticalPathInternal(tasks: readonly EngineeringTask[]): readonly EngineeringTaskId[] {
  const sorted = topologicalSort(tasks);
  if ('error' in sorted) return Object.freeze([]);

  const longestPath = new Map<string, number>();
  const predecessors = new Map<string, string | null>();

  for (const task of tasks) {
    longestPath.set(task.taskId, 0);
    predecessors.set(task.taskId, null);
  }

  for (const nodeId of sorted) {
    const task = tasks.find(t => t.taskId === nodeId);
    if (!task) continue;
    for (const dep of task.dependencies) {
      if (dep.type === 'depends_on') {
        const currentLen = (longestPath.get(nodeId) ?? 0);
        const depLen = (longestPath.get(dep.taskId) ?? 0) + 1;
        if (depLen > currentLen) {
          longestPath.set(nodeId, depLen);
          predecessors.set(nodeId, dep.taskId);
        }
      }
    }
  }

  let maxLen = 0;
  let lastNode: string | null = null;
  for (const [node, len] of longestPath) {
    if (len > maxLen) {
      maxLen = len;
      lastNode = node;
    }
  }

  const path: string[] = [];
  let current = lastNode;
  while (current) {
    path.unshift(current);
    current = predecessors.get(current) ?? null;
  }

  return Object.freeze(path);
}

function identifyParallelGroupsInternal(tasks: readonly EngineeringTask[]): readonly (readonly EngineeringTaskId[])[] {
  const sorted = topologicalSort(tasks);
  if ('error' in sorted) return Object.freeze([]);

  const level = new Map<string, number>();

  for (const task of tasks) {
    level.set(task.taskId, 0);
  }

  for (const nodeId of sorted) {
    const task = tasks.find(t => t.taskId === nodeId);
    if (!task) continue;
    let maxDepLevel = 0;
    for (const dep of task.dependencies) {
      if (dep.type === 'depends_on') {
        maxDepLevel = Math.max(maxDepLevel, (level.get(dep.taskId) ?? 0) + 1);
      }
    }
    level.set(nodeId, maxDepLevel);
  }

  const groups = new Map<number, string[]>();
  for (const [node, lvl] of level) {
    if (!groups.has(lvl)) groups.set(lvl, []);
    groups.get(lvl)!.push(node);
  }

  const result: readonly (readonly string[])[] = Object.freeze(
    [...groups.entries()].sort(([a], [b]) => a - b).map(([, nodes]) => Object.freeze(nodes))
  );

  return result;
}
