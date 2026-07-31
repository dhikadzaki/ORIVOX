import {
  AUTONOMOUS_PLANNING_SCHEMA_VERSION,
  createPlanningError,
  isAutonomousPlanStatus,
  isAutonomousPlanStepKind,
  isPlanningMetadata,
  type AutonomousPlan,
  type AutonomousPlanInput,
  type AutonomousPlanRevisionRequest,
  type AutonomousPlanStep,
  type PlanningError,
  type PlanningMetadata,
  type PlanningValidationResult,
} from './autonomous-planning-models.js';
import type { AutonomousPlanningPolicy } from './autonomous-planning-policy.js';

const ISO_TIMESTAMP_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const CONTROL_CHARACTER_PATTERN = /[\u0000-\u001f\u007f]/u;
const HIDDEN_REASONING_PATTERN = /chain[-_ ]?of[-_ ]?thought|hidden[-_ ]?reasoning|raw[-_ ]?thoughts?|scratchpad|system[-_ ]?prompt|raw[-_ ]?prompt/u;

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0 && !CONTROL_CHARACTER_PATTERN.test(value);

export const isStrictPlanningTimestamp = (value: unknown): value is string => {
  if (typeof value !== 'string' || !ISO_TIMESTAMP_PATTERN.test(value)) return false;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) && new Date(parsed).toISOString() === value;
};

export const containsHiddenReasoningMarker = (value: unknown): boolean => {
  if (typeof value === 'string') return HIDDEN_REASONING_PATTERN.test(value.toLowerCase());
  if (Array.isArray(value)) return value.some(containsHiddenReasoningMarker);
  if (value !== null && typeof value === 'object') {
    return Object.entries(value as Readonly<Record<string, unknown>>).some(([key, nested]) =>
      HIDDEN_REASONING_PATTERN.test(key.toLowerCase()) || containsHiddenReasoningMarker(nested),
    );
  }
  return false;
};

const result = (errors: readonly PlanningError[] = Object.freeze([])): PlanningValidationResult => Object.freeze({
  valid: errors.length === 0,
  warnings: Object.freeze([]),
  errors: Object.freeze([...errors]),
});

const stringError = (errors: PlanningError[], field: string, code: string): void => {
  errors.push(createPlanningError(code, `${field} must be a non-empty string without control characters.`));
};

const validateMetadata = (metadata: PlanningMetadata, errors: PlanningError[]): void => {
  if (!isPlanningMetadata(metadata)) errors.push(createPlanningError('PLANNING_METADATA_INVALID', 'Planning metadata must be JSON-safe scalar metadata.'));
  if (containsHiddenReasoningMarker(metadata)) errors.push(createPlanningError('PLANNING_HIDDEN_REASONING_REJECTED', 'Hidden reasoning markers are not allowed in planning metadata.'));
};

export const validateAutonomousPlanStep = (step: AutonomousPlanStep): PlanningValidationResult => {
  const errors: PlanningError[] = [];
  if (!isNonEmptyString(step.stepId)) stringError(errors, 'stepId', 'PLANNING_STEP_ID_INVALID');
  if (!isNonEmptyString(step.title)) stringError(errors, 'title', 'PLANNING_STEP_TITLE_INVALID');
  if (!isAutonomousPlanStepKind(step.kind)) errors.push(createPlanningError('PLANNING_STEP_KIND_INVALID', 'Plan step kind is invalid.'));
  if (!Array.isArray(step.dependsOn) || step.dependsOn.some((dependency) => !isNonEmptyString(dependency))) errors.push(createPlanningError('PLANNING_STEP_DEPENDENCY_INVALID', 'Plan step dependencies must be string step IDs.'));
  if (typeof step.sideEffect !== 'boolean' || typeof step.requiresApproval !== 'boolean') errors.push(createPlanningError('PLANNING_STEP_FLAGS_INVALID', 'Plan step flags must be booleans.'));
  if (!Array.isArray(step.acceptanceCriteria) || step.acceptanceCriteria.length === 0 || step.acceptanceCriteria.some((criterion) => !isNonEmptyString(criterion))) errors.push(createPlanningError('PLANNING_STEP_ACCEPTANCE_INVALID', 'Plan step acceptance criteria are required.'));
  if (!isNonEmptyString(step.safeSummary)) stringError(errors, 'safeSummary', 'PLANNING_STEP_SUMMARY_INVALID');
  if (containsHiddenReasoningMarker([step.title, step.safeSummary, ...step.acceptanceCriteria])) errors.push(createPlanningError('PLANNING_HIDDEN_REASONING_REJECTED', 'Hidden reasoning markers are not allowed in plan content.'));
  validateMetadata(step.metadata, errors);
  return result(errors);
};

const validateStepGraph = (steps: readonly AutonomousPlanStep[], errors: PlanningError[]): void => {
  const ids = new Set<string>();
  for (const step of steps) {
    if (ids.has(step.stepId)) errors.push(createPlanningError('PLANNING_STEP_DUPLICATE', 'Plan step IDs must be unique.'));
    ids.add(step.stepId);
  }
  for (const step of steps) {
    for (const dependency of step.dependsOn) {
      if (!ids.has(dependency)) errors.push(createPlanningError('PLANNING_STEP_DEPENDENCY_MISSING', 'Plan step dependency does not exist.'));
    }
  }
  const visiting = new Set<string>();
  const visited = new Set<string>();
  const byId = new Map(steps.map((step) => [step.stepId, step]));
  const visit = (stepId: string): void => {
    if (visited.has(stepId)) return;
    if (visiting.has(stepId)) {
      errors.push(createPlanningError('PLANNING_STEP_CYCLE', 'Plan step dependencies must be acyclic.'));
      return;
    }
    const step = byId.get(stepId);
    if (step === undefined) return;
    visiting.add(stepId);
    for (const dependency of step.dependsOn) visit(dependency);
    visiting.delete(stepId);
    visited.add(stepId);
  };
  for (const step of steps) visit(step.stepId);
};

export const validateAutonomousPlanInput = (input: AutonomousPlanInput, policy: AutonomousPlanningPolicy): PlanningValidationResult => {
  const errors: PlanningError[] = [];
  if (!isNonEmptyString(input.planId)) stringError(errors, 'planId', 'PLANNING_PLAN_ID_INVALID');
  if (!isNonEmptyString(input.objective)) stringError(errors, 'objective', 'PLANNING_OBJECTIVE_INVALID');
  if (containsHiddenReasoningMarker(input.objective)) errors.push(createPlanningError('PLANNING_HIDDEN_REASONING_REJECTED', 'Hidden reasoning markers are not allowed in objectives.'));
  if (!isStrictPlanningTimestamp(input.timestamp)) errors.push(createPlanningError('PLANNING_TIMESTAMP_INVALID', 'timestamp must be a canonical ISO timestamp.'));
  if (input.maxIterations !== undefined && (!Number.isInteger(input.maxIterations) || input.maxIterations < 1 || input.maxIterations > policy.maxLoopIterations)) errors.push(createPlanningError('PLANNING_MAX_ITERATIONS_INVALID', 'maxIterations must fit policy loop bounds.'));
  if (!Array.isArray(input.steps) || input.steps.length === 0 || input.steps.length > policy.maxSteps) errors.push(createPlanningError('PLANNING_STEPS_INVALID', 'Plan must contain steps within policy bounds.'));
  for (const step of input.steps) {
    errors.push(...validateAutonomousPlanStep(step).errors);
    if (!policy.allowedStepKinds.includes(step.kind)) errors.push(createPlanningError('PLANNING_STEP_KIND_DENIED', 'Step kind is not allowed by policy.'));
    if (policy.requireApprovalForSideEffects && step.sideEffect && !step.requiresApproval) errors.push(createPlanningError('PLANNING_SIDE_EFFECT_APPROVAL_REQUIRED', 'Side-effect steps require approval.'));
  }
  validateStepGraph(input.steps, errors);
  validateMetadata(input.metadata, errors);
  return result(errors);
};

export const validateAutonomousPlan = (plan: AutonomousPlan, policy: AutonomousPlanningPolicy): PlanningValidationResult => {
  const errors: PlanningError[] = [];
  if (plan.schemaVersion !== AUTONOMOUS_PLANNING_SCHEMA_VERSION) errors.push(createPlanningError('PLANNING_SCHEMA_VERSION_INVALID', 'Unsupported planning schema version.'));
  if (!isAutonomousPlanStatus(plan.status)) errors.push(createPlanningError('PLANNING_STATUS_INVALID', 'Plan status is invalid.'));
  if (!Number.isInteger(plan.version) || plan.version < 1) errors.push(createPlanningError('PLANNING_VERSION_INVALID', 'Plan version must be a positive integer.'));
  if (!isNonEmptyString(plan.revisionId)) stringError(errors, 'revisionId', 'PLANNING_REVISION_ID_INVALID');
  if (!isStrictPlanningTimestamp(plan.createdAt) || !isStrictPlanningTimestamp(plan.updatedAt)) errors.push(createPlanningError('PLANNING_TIMESTAMP_INVALID', 'Plan timestamps must be canonical ISO.'));
  if (!Number.isInteger(plan.currentIteration) || plan.currentIteration < 0 || plan.currentIteration > plan.maxIterations) errors.push(createPlanningError('PLANNING_ITERATION_INVALID', 'Plan iteration is outside bounds.'));
  errors.push(...validateAutonomousPlanInput({ planId: plan.planId, objective: plan.objective, timestamp: plan.createdAt, maxIterations: plan.maxIterations, steps: plan.steps, metadata: plan.metadata }, policy).errors);
  if (!Number.isFinite(plan.score.total) || plan.score.total < 0 || plan.score.total > 100) errors.push(createPlanningError('PLANNING_SCORE_INVALID', 'Plan score total must be from 0 to 100.'));
  if (plan.revisions.length === 0) errors.push(createPlanningError('PLANNING_REVISION_REQUIRED', 'Plan requires at least one revision.'));
  for (const revision of plan.revisions) {
    if (!isNonEmptyString(revision.revisionId) || !Number.isInteger(revision.version) || revision.version < 1 || !isStrictPlanningTimestamp(revision.timestamp) || !isNonEmptyString(revision.changeSummary) || !isNonEmptyString(revision.reasonSummary)) errors.push(createPlanningError('PLANNING_REVISION_INVALID', 'Plan revision is invalid.'));
    if (containsHiddenReasoningMarker([revision.changeSummary, revision.reasonSummary, revision.metadata])) errors.push(createPlanningError('PLANNING_HIDDEN_REASONING_REJECTED', 'Hidden reasoning markers are not allowed in revisions.'));
  }
  return result(errors);
};

export const validateAutonomousPlanRevisionRequest = (request: AutonomousPlanRevisionRequest, policy: AutonomousPlanningPolicy): PlanningValidationResult => {
  const errors: PlanningError[] = [];
  if (!isNonEmptyString(request.planId)) stringError(errors, 'planId', 'PLANNING_PLAN_ID_INVALID');
  if (!isStrictPlanningTimestamp(request.timestamp)) errors.push(createPlanningError('PLANNING_TIMESTAMP_INVALID', 'timestamp must be a canonical ISO timestamp.'));
  if (!isNonEmptyString(request.reasonSummary) || !isNonEmptyString(request.changeSummary)) errors.push(createPlanningError('PLANNING_REVISION_SUMMARY_INVALID', 'Revision reason and change summaries are required.'));
  if (containsHiddenReasoningMarker([request.reasonSummary, request.changeSummary, request.objective ?? '', request.metadata])) errors.push(createPlanningError('PLANNING_HIDDEN_REASONING_REJECTED', 'Hidden reasoning markers are not allowed in revision requests.'));
  if (request.replacementSteps !== undefined) {
    if (request.replacementSteps.length === 0 || request.replacementSteps.length > policy.maxSteps) errors.push(createPlanningError('PLANNING_STEPS_INVALID', 'Replacement steps must fit policy bounds.'));
    for (const step of request.replacementSteps) errors.push(...validateAutonomousPlanStep(step).errors);
    validateStepGraph(request.replacementSteps, errors);
  }
  validateMetadata(request.metadata, errors);
  return result(errors);
};

export const validateAutonomousPlanningPolicy = (policy: AutonomousPlanningPolicy): PlanningValidationResult => {
  const errors: PlanningError[] = [];
  if (policy.schemaVersion !== AUTONOMOUS_PLANNING_SCHEMA_VERSION) errors.push(createPlanningError('PLANNING_SCHEMA_VERSION_INVALID', 'Unsupported planning policy schema version.'));
  if (!isNonEmptyString(policy.policyId)) stringError(errors, 'policyId', 'PLANNING_POLICY_ID_INVALID');
  if (policy.allowedStepKinds.length === 0 || policy.allowedStepKinds.some((kind) => !isAutonomousPlanStepKind(kind))) errors.push(createPlanningError('PLANNING_ALLOWED_STEP_KIND_INVALID', 'allowedStepKinds must contain valid step kinds.'));
  if (!Number.isInteger(policy.maxSteps) || policy.maxSteps < 1) errors.push(createPlanningError('PLANNING_MAX_STEPS_INVALID', 'maxSteps must be a positive integer.'));
  if (!Number.isInteger(policy.maxLoopIterations) || policy.maxLoopIterations < 1) errors.push(createPlanningError('PLANNING_MAX_LOOP_INVALID', 'maxLoopIterations must be a positive integer.'));
  if (!Number.isInteger(policy.maxReplans) || policy.maxReplans < 0) errors.push(createPlanningError('PLANNING_MAX_REPLANS_INVALID', 'maxReplans must be a non-negative integer.'));
  if (policy.requireApprovalForSideEffects !== true) errors.push(createPlanningError('PLANNING_SIDE_EFFECT_POLICY_INVALID', 'Side-effect approval must be required.'));
  if (!Number.isFinite(policy.minimumScoreForApproval) || policy.minimumScoreForApproval < 0 || policy.minimumScoreForApproval > 100) errors.push(createPlanningError('PLANNING_MINIMUM_SCORE_INVALID', 'minimumScoreForApproval must be from 0 to 100.'));
  validateMetadata(policy.metadata, errors);
  return result(errors);
};
