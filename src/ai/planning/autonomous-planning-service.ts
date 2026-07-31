import {
  DURABLE_EXECUTION_SCHEMA_VERSION,
  createDurableExecutionMetadata,
  deterministicWorkflowId,
  type WorkflowDefinition,
  type WorkflowStepDefinition,
} from '../durable-execution/index.js';
import {
  AUTONOMOUS_PLANNING_SCHEMA_VERSION,
  createPlanningError,
  createPlanningMetadata,
  deterministicAutonomousPlanRevisionId,
  deterministicPlanningAuditEventId,
  type AutonomousPlan,
  type AutonomousPlanInput,
  type AutonomousPlanRevision,
  type AutonomousPlanRevisionRequest,
  type AutonomousPlanScore,
  type AutonomousPlanStatus,
  type AutonomousPlanStep,
  type PlanningAuditEvent,
  type PlanningAuditEventType,
  type PlanningError,
  type PlanningMetadata,
  type PlanningResult,
} from './autonomous-planning-models.js';
import { DEFAULT_AUTONOMOUS_PLANNING_POLICY, createAutonomousPlanningPolicy, type AutonomousPlanningPolicy } from './autonomous-planning-policy.js';
import {
  isStrictPlanningTimestamp,
  validateAutonomousPlan,
  validateAutonomousPlanInput,
  validateAutonomousPlanRevisionRequest,
  validateAutonomousPlanningPolicy,
} from './autonomous-planning-validation.js';

export type AutonomousPlanningService = Readonly<{
  createPlan(input: AutonomousPlanInput): PlanningResult<AutonomousPlan>;
  revisePlan(request: AutonomousPlanRevisionRequest): PlanningResult<AutonomousPlan>;
  compilePlanToWorkflow(planId: string, timestamp: string): PlanningResult<WorkflowDefinition>;
  recordIteration(planId: string, timestamp: string): PlanningResult<AutonomousPlan>;
  getPlan(planId: string): AutonomousPlan | undefined;
  listAuditEvents(planId?: string): readonly PlanningAuditEvent[];
  clear(timestamp: string): PlanningResult;
}>;

const safeTimestamp = (timestamp: string): string =>
  isStrictPlanningTimestamp(timestamp) ? timestamp : '1970-01-01T00:00:00.000Z';

const clonePlan = (plan: AutonomousPlan): AutonomousPlan => structuredClone(plan) as AutonomousPlan;
const cloneWorkflow = (workflow: WorkflowDefinition): WorkflowDefinition => structuredClone(workflow) as WorkflowDefinition;

const result = <TValue>(details: Partial<PlanningResult<TValue>> = Object.freeze({})): PlanningResult<TValue> => Object.freeze({
  ok: details.ok ?? (details.errors === undefined || details.errors.length === 0),
  ...(details.value === undefined ? {} : { value: details.value }),
  values: Object.freeze([...(details.values ?? [])]),
  warnings: Object.freeze([...(details.warnings ?? [])]),
  errors: Object.freeze([...(details.errors ?? [])]),
  auditEvents: Object.freeze([...(details.auditEvents ?? [])]),
  metadata: createPlanningMetadata(details.metadata),
});

const average = (values: readonly number[]): number => values.reduce((sum, value) => sum + value, 0) / values.length;

export const scoreAutonomousPlan = (steps: readonly AutonomousPlanStep[], maxIterations: number): AutonomousPlanScore => {
  const hasValidation = steps.some((step) => step.kind === 'validation');
  const sideEffects = steps.filter((step) => step.sideEffect);
  const sideEffectApprovalRatio = sideEffects.length === 0 ? 1 : sideEffects.filter((step) => step.requiresApproval).length / sideEffects.length;
  const dependencyCoverage = steps.length === 0 ? 0 : steps.filter((step, index) => index === 0 || step.dependsOn.length > 0).length / steps.length;
  const acceptanceCoverage = steps.length === 0 ? 0 : steps.filter((step) => step.acceptanceCriteria.length > 0).length / steps.length;
  const feasibility = Math.round(100 * dependencyCoverage);
  const safety = Math.round(100 * sideEffectApprovalRatio);
  const completeness = Math.round(100 * average([acceptanceCoverage, hasValidation ? 1 : 0]));
  const boundedness = maxIterations <= 3 ? 100 : Math.max(0, 100 - (maxIterations - 3) * 10);
  const total = Math.round(average([feasibility, safety, completeness, boundedness]));
  const reasons = Object.freeze([
    `dependencyCoverage=${dependencyCoverage.toFixed(2)}`,
    `sideEffectApprovalRatio=${sideEffectApprovalRatio.toFixed(2)}`,
    `acceptanceCoverage=${acceptanceCoverage.toFixed(2)}`,
    `maxIterations=${maxIterations}`,
  ]);
  return Object.freeze({ feasibility, safety, completeness, boundedness, total, reasons });
};

export const compileAutonomousPlanToWorkflow = (plan: AutonomousPlan): WorkflowDefinition => {
  const steps: readonly WorkflowStepDefinition[] = Object.freeze(plan.steps.map((step) => Object.freeze({
    stepId: step.stepId,
    title: step.title,
    dependsOn: Object.freeze([...step.dependsOn]),
    sideEffect: step.sideEffect,
    metadata: createDurableExecutionMetadata({ planId: plan.planId, planRevisionId: plan.revisionId, stepKind: step.kind, requiresApproval: step.requiresApproval }),
  })));
  return Object.freeze({
    schemaVersion: DURABLE_EXECUTION_SCHEMA_VERSION,
    workflowId: deterministicWorkflowId('planning', plan.planId),
    version: plan.version.toString(),
    title: `Workflow for ${plan.objective}`,
    steps,
    metadata: createDurableExecutionMetadata({ planId: plan.planId, planRevisionId: plan.revisionId, compiledFrom: 'autonomous.plan' }),
  });
};

export const createAutonomousPlanningService = (
  policy: AutonomousPlanningPolicy = DEFAULT_AUTONOMOUS_PLANNING_POLICY,
): AutonomousPlanningService => {
  const resolvedPolicy = createAutonomousPlanningPolicy(policy);
  let plans = Object.freeze([] as AutonomousPlan[]);
  let auditEvents = Object.freeze([] as PlanningAuditEvent[]);

  const appendEvent = (event: PlanningAuditEvent): void => {
    auditEvents = Object.freeze([...auditEvents, event].sort((left, right) => left.planId.localeCompare(right.planId) || left.sequence - right.sequence));
  };

  const eventFor = (
    planId: string,
    eventType: PlanningAuditEventType,
    status: AutonomousPlanStatus,
    timestamp: string,
    safeSummary: string,
    metadata: PlanningMetadata = Object.freeze({}),
  ): PlanningAuditEvent => {
    const sequence = auditEvents.filter((event) => event.planId === planId).length + 1;
    return Object.freeze({
      eventId: deterministicPlanningAuditEventId(planId, sequence),
      planId,
      sequence,
      eventType,
      status,
      timestamp: safeTimestamp(timestamp),
      safeSummary,
      metadata: createPlanningMetadata(metadata),
    });
  };

  const readPlan = (planId: string): AutonomousPlan | undefined => plans.find((plan) => plan.planId === planId);
  const replacePlan = (plan: AutonomousPlan): void => {
    plans = Object.freeze([...plans.filter((item) => item.planId !== plan.planId), clonePlan(plan)].sort((left, right) => left.planId.localeCompare(right.planId)));
  };

  const fail = <TValue>(planId: string, eventType: PlanningAuditEventType, timestamp: string, summary: string, errors: readonly PlanningError[]): PlanningResult<TValue> => {
    const event = eventFor(planId, eventType, 'blocked', timestamp, summary);
    appendEvent(event);
    return result({ ok: false, errors, auditEvents: Object.freeze([event]) });
  };

  const service: AutonomousPlanningService = Object.freeze({
    createPlan: (input): PlanningResult<AutonomousPlan> => {
      const policyValidation = validateAutonomousPlanningPolicy(resolvedPolicy);
      const inputValidation = validateAutonomousPlanInput(input, resolvedPolicy);
      const errors = Object.freeze([...policyValidation.errors, ...inputValidation.errors]);
      if (readPlan(input.planId) !== undefined) return fail(input.planId, 'planning.plan.created', input.timestamp, 'Plan creation blocked because plan already exists.', Object.freeze([createPlanningError('PLANNING_PLAN_DUPLICATE', 'Plan already exists.')])) ;
      if (errors.length > 0) return fail(input.planId, 'planning.plan.created', input.timestamp, 'Plan creation blocked by validation.', errors);
      const maxIterations = input.maxIterations ?? resolvedPolicy.maxLoopIterations;
      const revision: AutonomousPlanRevision = Object.freeze({
        revisionId: deterministicAutonomousPlanRevisionId(input.planId, 1),
        version: 1,
        timestamp: input.timestamp,
        changeSummary: 'Initial structured plan created.',
        reasonSummary: 'Initial planning request.',
        metadata: createPlanningMetadata(),
      });
      const plan: AutonomousPlan = Object.freeze({
        schemaVersion: AUTONOMOUS_PLANNING_SCHEMA_VERSION,
        planId: input.planId,
        objective: input.objective,
        status: 'draft',
        version: 1,
        revisionId: revision.revisionId,
        createdAt: input.timestamp,
        updatedAt: input.timestamp,
        maxIterations,
        currentIteration: 0,
        steps: Object.freeze(input.steps.map((step) => Object.freeze({ ...step, dependsOn: Object.freeze([...step.dependsOn]), acceptanceCriteria: Object.freeze([...step.acceptanceCriteria]), metadata: createPlanningMetadata(step.metadata) }))),
        score: scoreAutonomousPlan(input.steps, maxIterations),
        revisions: Object.freeze([revision]),
        metadata: createPlanningMetadata(input.metadata),
      });
      const planValidation = validateAutonomousPlan(plan, resolvedPolicy);
      if (!planValidation.valid) return fail(input.planId, 'planning.plan.created', input.timestamp, 'Plan creation blocked by plan validation.', planValidation.errors);
      replacePlan(plan);
      const event = eventFor(plan.planId, 'planning.plan.created', plan.status, input.timestamp, 'Structured autonomous plan created.', createPlanningMetadata({ score: plan.score.total }));
      appendEvent(event);
      return result({ value: clonePlan(plan), values: Object.freeze([clonePlan(plan)]), auditEvents: Object.freeze([event]) });
    },
    revisePlan: (request): PlanningResult<AutonomousPlan> => {
      const current = readPlan(request.planId);
      const validation = validateAutonomousPlanRevisionRequest(request, resolvedPolicy);
      if (current === undefined) return fail(request.planId, 'planning.replan.blocked', request.timestamp, 'Replan blocked because plan was not found.', Object.freeze([createPlanningError('PLANNING_PLAN_NOT_FOUND', 'Plan was not found.')])) ;
      if (!validation.valid) return fail(request.planId, 'planning.replan.blocked', request.timestamp, 'Replan blocked by validation.', validation.errors);
      const replanCount = current.revisions.length - 1;
      if (replanCount >= resolvedPolicy.maxReplans) return fail(request.planId, 'planning.replan.blocked', request.timestamp, 'Replan limit reached.', Object.freeze([createPlanningError('PLANNING_REPLAN_LIMIT_REACHED', 'Plan cannot be revised beyond maxReplans.')])) ;
      const nextVersion = current.version + 1;
      const nextSteps = request.replacementSteps ?? current.steps;
      const nextRevision: AutonomousPlanRevision = Object.freeze({
        revisionId: deterministicAutonomousPlanRevisionId(current.planId, nextVersion),
        version: nextVersion,
        parentRevisionId: current.revisionId,
        timestamp: request.timestamp,
        changeSummary: request.changeSummary,
        reasonSummary: request.reasonSummary,
        metadata: createPlanningMetadata(request.metadata),
      });
      const nextPlan: AutonomousPlan = Object.freeze({
        ...current,
        objective: request.objective ?? current.objective,
        status: 'revising',
        version: nextVersion,
        revisionId: nextRevision.revisionId,
        updatedAt: request.timestamp,
        steps: Object.freeze(nextSteps.map((step) => Object.freeze({ ...step, dependsOn: Object.freeze([...step.dependsOn]), acceptanceCriteria: Object.freeze([...step.acceptanceCriteria]), metadata: createPlanningMetadata(step.metadata) }))),
        score: scoreAutonomousPlan(nextSteps, current.maxIterations),
        revisions: Object.freeze([...current.revisions, nextRevision]),
      });
      const planValidation = validateAutonomousPlan(nextPlan, resolvedPolicy);
      if (!planValidation.valid) return fail(request.planId, 'planning.replan.blocked', request.timestamp, 'Replan blocked by plan validation.', planValidation.errors);
      replacePlan(nextPlan);
      const event = eventFor(nextPlan.planId, 'planning.plan.revised', nextPlan.status, request.timestamp, 'Structured autonomous plan revised.', createPlanningMetadata({ version: nextVersion }));
      appendEvent(event);
      return result({ value: clonePlan(nextPlan), values: Object.freeze([clonePlan(nextPlan)]), auditEvents: Object.freeze([event]) });
    },
    compilePlanToWorkflow: (planId, timestamp): PlanningResult<WorkflowDefinition> => {
      const plan = readPlan(planId);
      if (plan === undefined) return fail(planId, 'planning.workflow.compiled', timestamp, 'Workflow compilation blocked because plan was not found.', Object.freeze([createPlanningError('PLANNING_PLAN_NOT_FOUND', 'Plan was not found.')])) ;
      if (!isStrictPlanningTimestamp(timestamp)) return fail(planId, 'planning.workflow.compiled', timestamp, 'Workflow compilation blocked by invalid timestamp.', Object.freeze([createPlanningError('PLANNING_TIMESTAMP_INVALID', 'timestamp must be canonical ISO.')])) ;
      const validation = validateAutonomousPlan(plan, resolvedPolicy);
      if (!validation.valid) return fail(planId, 'planning.workflow.compiled', timestamp, 'Workflow compilation blocked by plan validation.', validation.errors);
      const workflow = compileAutonomousPlanToWorkflow(plan);
      const event = eventFor(plan.planId, 'planning.workflow.compiled', plan.status, timestamp, 'Autonomous plan compiled to durable workflow definition.', createPlanningMetadata({ workflowId: workflow.workflowId }));
      appendEvent(event);
      return result({ value: cloneWorkflow(workflow), values: Object.freeze([cloneWorkflow(workflow)]), auditEvents: Object.freeze([event]) });
    },
    recordIteration: (planId, timestamp): PlanningResult<AutonomousPlan> => {
      const current = readPlan(planId);
      if (current === undefined) return fail(planId, 'planning.iteration.blocked', timestamp, 'Iteration blocked because plan was not found.', Object.freeze([createPlanningError('PLANNING_PLAN_NOT_FOUND', 'Plan was not found.')])) ;
      if (!isStrictPlanningTimestamp(timestamp)) return fail(planId, 'planning.iteration.blocked', timestamp, 'Iteration blocked by invalid timestamp.', Object.freeze([createPlanningError('PLANNING_TIMESTAMP_INVALID', 'timestamp must be canonical ISO.')])) ;
      if (current.currentIteration >= current.maxIterations) {
        const blocked = Object.freeze({ ...current, status: 'blocked' as const, updatedAt: timestamp });
        replacePlan(blocked);
        return fail(planId, 'planning.iteration.blocked', timestamp, 'Autonomous loop iteration limit reached.', Object.freeze([createPlanningError('PLANNING_LOOP_LIMIT_REACHED', 'Plan reached maxIterations.')])) ;
      }
      const next = Object.freeze({ ...current, status: 'running' as const, currentIteration: current.currentIteration + 1, updatedAt: timestamp });
      replacePlan(next);
      const event = eventFor(planId, 'planning.iteration.recorded', next.status, timestamp, 'Autonomous loop iteration recorded.', createPlanningMetadata({ currentIteration: next.currentIteration, maxIterations: next.maxIterations }));
      appendEvent(event);
      return result({ value: clonePlan(next), values: Object.freeze([clonePlan(next)]), auditEvents: Object.freeze([event]) });
    },
    getPlan: (planId): AutonomousPlan | undefined => {
      const plan = readPlan(planId);
      return plan === undefined ? undefined : clonePlan(plan);
    },
    listAuditEvents: (planId): readonly PlanningAuditEvent[] => {
      const filtered = planId === undefined ? auditEvents : auditEvents.filter((event) => event.planId === planId);
      return Object.freeze(filtered.map((event) => structuredClone(event) as PlanningAuditEvent));
    },
    clear: (timestamp): PlanningResult => {
      plans = Object.freeze([] as AutonomousPlan[]);
      const event = eventFor('planning.clear', 'planning.state.cleared', 'completed', timestamp, 'Autonomous planning state cleared.');
      appendEvent(event);
      return result({ auditEvents: Object.freeze([event]) });
    },
  });

  return service;
};
