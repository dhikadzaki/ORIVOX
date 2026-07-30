import assert from 'node:assert/strict';
import test from 'node:test';
import { createPlanOrchestrator } from '../../../src/core/engineering/planning/plan-orchestrator.js';
import type { EngineeringPlan, EngineeringTask } from '../../../src/core/engineering/planning/plan-models.js';

test('plan orchestrator - creates a plan with tasks', () => {
  const orchestrator = createPlanOrchestrator();
  const result = orchestrator.createPlan({
    specificationId: 'spec-1',
    name: '4.5C Implementation Plan',
    tasks: [
      { name: 'Inspect', description: 'Inspect existing code', category: 'inspection', order: 1 },
      { name: 'Design', description: 'Design the plan', category: 'design', order: 2, dependencies: [{ taskId: '', type: 'depends_on' }] },
    ],
  });

  assert.ok(result.ok);
  assert.ok(result.value);
  assert.strictEqual(result.value.name, '4.5C Implementation Plan');
  assert.strictEqual(result.value.tasks.length, 2);
  assert.ok(result.value.planId.startsWith('eng-plan-'));
});

test('plan orchestrator - rejects empty specification ID', () => {
  const orchestrator = createPlanOrchestrator();
  const result = orchestrator.createPlan({
    specificationId: '',
    name: 'Test',
    tasks: [{ name: 'Task', description: 'desc', category: 'implementation', order: 1 }],
  });
  assert.ok(!result.ok);
});

test('plan orchestrator - rejects plan with no tasks', () => {
  const orchestrator = createPlanOrchestrator();
  const result = orchestrator.createPlan({
    specificationId: 'spec-1',
    name: 'Empty',
    tasks: [],
  });
  assert.ok(!result.ok);
});

test('plan orchestrator - detects dependency cycles via detectCycles', () => {
  const orchestrator = createPlanOrchestrator();
  const result = orchestrator.createPlan({
    specificationId: 'spec-1',
    name: 'Acyclic',
    tasks: [
      { name: 'A', description: 'A', category: 'implementation', order: 1 },
      { name: 'B', description: 'B', category: 'implementation', order: 2 },
      { name: 'C', description: 'C', category: 'implementation', order: 3 },
    ],
  });

  assert.ok(result.value);
  const tasks = result.value.tasks;
  const taskA = tasks[0];
  const taskB = tasks[1];
  const taskC = tasks[2];

  const cyclicTasks = tasks.map(t => ({ ...t }));
  const modA = { ...cyclicTasks[0], dependencies: Object.freeze([{ taskId: taskC.taskId, type: 'depends_on' as const }]) };
  const modB = { ...cyclicTasks[1], dependencies: Object.freeze([{ taskId: taskA.taskId, type: 'depends_on' as const }]) };
  const modC = { ...cyclicTasks[2], dependencies: Object.freeze([{ taskId: taskB.taskId, type: 'depends_on' as const }]) };

  const cycleResult = orchestrator.detectCycles({
    ...result.value,
    tasks: Object.freeze([modA, modB, modC]),
  } as unknown as EngineeringPlan);

  assert.ok(cycleResult.ok);
  assert.ok(cycleResult.value!.length > 0, 'Expected cycle detection to find cycles');
});

test('plan orchestrator - compileExecutionOrder returns topological sort', () => {
  const orchestrator = createPlanOrchestrator();
  const base = orchestrator.createPlan({
    specificationId: 'spec-1',
    name: 'Dependency Chain',
    tasks: [
      { name: 'Setup', description: 'Setup', category: 'implementation', order: 1 },
      { name: 'Build', description: 'Build', category: 'implementation', order: 2 },
      { name: 'Test', description: 'Test', category: 'testing', order: 3 },
    ],
  });

  assert.ok(base.value);
  const tasks = base.value.tasks;
  const setupTask = tasks.find(t => t.name === 'Setup')!;
  const buildTask = tasks.find(t => t.name === 'Build')!;
  const testTask = tasks.find(t => t.name === 'Test')!;

  const withDeps = orchestrator.replan(base.value, tasks.map(t => {
    if (t.name === 'Build') return { ...t, dependencies: Object.freeze([{ taskId: setupTask.taskId, type: 'depends_on' as const }]) };
    if (t.name === 'Test') return { ...t, dependencies: Object.freeze([{ taskId: buildTask.taskId, type: 'depends_on' as const }]) };
    return t;
  }));

  assert.ok(withDeps.value);
  const order = orchestrator.compileExecutionOrder(withDeps.value);
  assert.ok(order.ok);
  assert.strictEqual(order.value!.length, 3);
  assert.strictEqual(order.value![0], setupTask.taskId);
  assert.strictEqual(order.value![2], testTask.taskId);
});

test('plan orchestrator - detectMissingDependencies', () => {
  const orchestrator = createPlanOrchestrator();
  const planResult = orchestrator.createPlan({
    specificationId: 'spec-1',
    name: 'Missing Deps',
    tasks: [
      { name: 'Task', description: 'desc', category: 'implementation', order: 1, dependencies: [{ taskId: 'nonexistent-task', type: 'depends_on' }] },
    ],
  });

  assert.ok(planResult.value);
  const missing = orchestrator.detectMissingDependencies(planResult.value);
  assert.ok(missing.ok);
  assert.ok(missing.value!.length > 0);
});

test('plan orchestrator - identifyCriticalPath', () => {
  const orchestrator = createPlanOrchestrator();
  const base = orchestrator.createPlan({
    specificationId: 'spec-1',
    name: 'Critical Path',
    tasks: [
      { name: 'A', description: 'A', category: 'implementation', order: 1 },
      { name: 'B', description: 'B', category: 'implementation', order: 2 },
      { name: 'C', description: 'C', category: 'implementation', order: 3 },
    ],
  });

  assert.ok(base.value);
  const tasks = base.value.tasks;
  const a = tasks.find(t => t.name === 'A')!;
  const b = tasks.find(t => t.name === 'B')!;

  const withDeps = orchestrator.replan(base.value, tasks.map(t => {
    if (t.name === 'B') return { ...t, dependencies: Object.freeze([{ taskId: a.taskId, type: 'depends_on' as const }]) };
    if (t.name === 'C') return { ...t, dependencies: Object.freeze([{ taskId: b.taskId, type: 'depends_on' as const }]) };
    return t;
  }));

  assert.ok(withDeps.value);
  const criticalPath = orchestrator.identifyCriticalPath(withDeps.value);
  assert.ok(criticalPath.ok);
  assert.strictEqual(criticalPath.value!.length, 3);
});

test('plan orchestrator - identifyParallelGroups', () => {
  const orchestrator = createPlanOrchestrator();
  const base = orchestrator.createPlan({
    specificationId: 'spec-1',
    name: 'Parallel',
    tasks: [
      { name: 'Setup', description: 'Setup', category: 'implementation', order: 1 },
      { name: 'TaskA', description: 'TaskA', category: 'implementation', order: 2 },
      { name: 'TaskB', description: 'TaskB', category: 'implementation', order: 2 },
    ],
  });

  assert.ok(base.value);
  const tasks = base.value.tasks;
  const setup = tasks.find(t => t.name === 'Setup')!;

  const withDeps = orchestrator.replan(base.value, tasks.map(t => {
    if (t.name === 'TaskA' || t.name === 'TaskB') return { ...t, dependencies: Object.freeze([{ taskId: setup.taskId, type: 'depends_on' as const }]) };
    return t;
  }));

  assert.ok(withDeps.value);
  const groups = orchestrator.identifyParallelGroups(withDeps.value);
  assert.ok(groups.ok);
  assert.ok(groups.value!.length >= 2);
  const parallelGroup = groups.value!.find(g => g.length > 1);
  assert.ok(parallelGroup, 'Expected a parallel group with multiple tasks');
});

test('plan orchestrator - replan with updated tasks', () => {
  const orchestrator = createPlanOrchestrator();
  const planResult = orchestrator.createPlan({
    specificationId: 'spec-1',
    name: 'Replan',
    tasks: [
      { name: 'Task1', description: 'desc', category: 'implementation', order: 1 },
    ],
  });

  assert.ok(planResult.value);
  const originalTasks = planResult.value.tasks;

  const updatedTasks = originalTasks.map(t => ({
    ...t,
    name: 'Task1 Updated',
    updatedAt: new Date().toISOString(),
  }));

  const replanResult = orchestrator.replan(planResult.value, updatedTasks as unknown as readonly EngineeringTask[]);
  assert.ok(replanResult.ok);
  assert.strictEqual(replanResult.value!.version, 2);
});
