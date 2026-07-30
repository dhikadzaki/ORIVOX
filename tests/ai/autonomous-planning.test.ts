import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  createAutonomousPlanningPolicy,
  createAutonomousPlanningService,
  createPlanningMetadata,
  deterministicWorkflowId,
  scoreAutonomousPlan,
  validateAutonomousPlanningPolicy,
  type AutonomousPlanStep,
} from '../../src/ai/index.js';

const T0 = '2026-01-01T00:00:00.000Z';
const T1 = '2026-01-01T00:01:00.000Z';
const T2 = '2026-01-01T00:02:00.000Z';
const T3 = '2026-01-01T00:03:00.000Z';

const steps = (): readonly AutonomousPlanStep[] => Object.freeze([
  Object.freeze({
    stepId: 'understand',
    title: 'Understand request',
    kind: 'analysis',
    dependsOn: Object.freeze([]),
    sideEffect: false,
    requiresApproval: false,
    acceptanceCriteria: Object.freeze(['Request scope is summarized safely.']),
    safeSummary: 'Summarize objective and constraints.',
    metadata: createPlanningMetadata(),
  }),
  Object.freeze({
    stepId: 'edit',
    title: 'Prepare workspace edit',
    kind: 'tool',
    dependsOn: Object.freeze(['understand']),
    sideEffect: true,
    requiresApproval: true,
    acceptanceCriteria: Object.freeze(['Edit plan references files and approval boundary.']),
    safeSummary: 'Prepare a scoped workspace edit.',
    metadata: createPlanningMetadata({ capability: 'filesystem.write.scoped' }),
  }),
  Object.freeze({
    stepId: 'validate',
    title: 'Validate result',
    kind: 'validation',
    dependsOn: Object.freeze(['edit']),
    sideEffect: false,
    requiresApproval: false,
    acceptanceCriteria: Object.freeze(['Verification command and expected signal are recorded.']),
    safeSummary: 'Validate implementation with tests.',
    metadata: createPlanningMetadata(),
  }),
]);

describe('Planning and Autonomous Orchestration', () => {
  it('creates structured plans, scores them, and rejects hidden reasoning storage', () => {
    const policy = createAutonomousPlanningPolicy({ maxLoopIterations: 2, maxReplans: 1 });
    const service = createAutonomousPlanningService(policy);
    assert.equal(validateAutonomousPlanningPolicy(policy).valid, true);

    const created = service.createPlan({
      planId: 'plan.001',
      objective: 'Implement a secure bounded workflow.',
      timestamp: T0,
      maxIterations: 2,
      steps: steps(),
      metadata: createPlanningMetadata({ source: 'test' }),
    });
    assert.equal(created.ok, true);
    assert.equal(created.value?.score.total, scoreAutonomousPlan(steps(), 2).total);
    assert.equal(created.value?.revisions.length, 1);

    const hidden = service.createPlan({
      planId: 'plan.hidden',
      objective: 'Store chain-of-thought for later replay.',
      timestamp: T0,
      steps: steps(),
      metadata: createPlanningMetadata(),
    });
    assert.equal(hidden.ok, false);
    assert.equal(hidden.errors.some((error) => error.code === 'PLANNING_HIDDEN_REASONING_REJECTED'), true);
  });

  it('compiles plans to durable workflow definitions without executing them', () => {
    const service = createAutonomousPlanningService();
    const created = service.createPlan({
      planId: 'plan.workflow',
      objective: 'Compile a safe workflow.',
      timestamp: T0,
      steps: steps(),
      metadata: createPlanningMetadata(),
    });
    assert.equal(created.ok, true);

    const compiled = service.compilePlanToWorkflow('plan.workflow', T1);
    assert.equal(compiled.ok, true);
    assert.equal(compiled.value?.workflowId, deterministicWorkflowId('planning', 'plan.workflow'));
    assert.deepEqual(compiled.value?.steps.map((step) => step.stepId), ['understand', 'edit', 'validate']);
    assert.equal(compiled.value?.steps.find((step) => step.stepId === 'edit')?.sideEffect, true);
    assert.equal(compiled.value?.metadata.compiledFrom, 'autonomous.plan');
  });

  it('bounds autonomous loop iterations', () => {
    const service = createAutonomousPlanningService(createAutonomousPlanningPolicy({ maxLoopIterations: 2 }));
    service.createPlan({
      planId: 'plan.loop',
      objective: 'Run bounded loop.',
      timestamp: T0,
      maxIterations: 2,
      steps: steps(),
      metadata: createPlanningMetadata(),
    });

    assert.equal(service.recordIteration('plan.loop', T1).value?.currentIteration, 1);
    assert.equal(service.recordIteration('plan.loop', T2).value?.currentIteration, 2);
    const blocked = service.recordIteration('plan.loop', T3);
    assert.equal(blocked.ok, false);
    assert.equal(blocked.errors[0]?.code, 'PLANNING_LOOP_LIMIT_REACHED');
    assert.equal(service.getPlan('plan.loop')?.status, 'blocked');
  });

  it('bounds replanning and returns defensive copies', () => {
    const service = createAutonomousPlanningService(createAutonomousPlanningPolicy({ maxReplans: 1 }));
    service.createPlan({
      planId: 'plan.replan',
      objective: 'Initial objective.',
      timestamp: T0,
      steps: steps(),
      metadata: createPlanningMetadata(),
    });

    const revised = service.revisePlan({
      planId: 'plan.replan',
      timestamp: T1,
      reasonSummary: 'Validation found a missing documentation step.',
      changeSummary: 'Clarified objective while preserving bounded steps.',
      objective: 'Revised objective.',
      metadata: createPlanningMetadata({ reviewer: 'test' }),
    });
    assert.equal(revised.ok, true);
    assert.equal(revised.value?.version, 2);
    assert.equal(revised.value?.revisions.length, 2);

    const blocked = service.revisePlan({
      planId: 'plan.replan',
      timestamp: T2,
      reasonSummary: 'Second replan attempt.',
      changeSummary: 'Should be blocked by policy.',
      metadata: createPlanningMetadata(),
    });
    assert.equal(blocked.ok, false);
    assert.equal(blocked.errors[0]?.code, 'PLANNING_REPLAN_LIMIT_REACHED');

    const read = service.getPlan('plan.replan');
    assert(read);
    (read as { objective: string }).objective = 'mutated';
    assert.equal(service.getPlan('plan.replan')?.objective, 'Revised objective.');
  });

  it('rejects missing dependencies and unapproved side-effect steps', () => {
    const service = createAutonomousPlanningService();
    const invalidDependency = service.createPlan({
      planId: 'plan.invalid.dependency',
      objective: 'Invalid dependency.',
      timestamp: T0,
      steps: [Object.freeze({ ...steps()[1], dependsOn: Object.freeze(['missing']) })],
      metadata: createPlanningMetadata(),
    });
    assert.equal(invalidDependency.ok, false);
    assert.equal(invalidDependency.errors.some((error) => error.code === 'PLANNING_STEP_DEPENDENCY_MISSING'), true);

    const unapprovedSideEffect = service.createPlan({
      planId: 'plan.invalid.approval',
      objective: 'Invalid side effect.',
      timestamp: T0,
      steps: [Object.freeze({ ...steps()[1], dependsOn: Object.freeze([]), requiresApproval: false })],
      metadata: createPlanningMetadata(),
    });
    assert.equal(unapprovedSideEffect.ok, false);
    assert.equal(unapprovedSideEffect.errors.some((error) => error.code === 'PLANNING_SIDE_EFFECT_APPROVAL_REQUIRED'), true);
  });
});
