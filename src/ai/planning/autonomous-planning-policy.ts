import {
  AUTONOMOUS_PLAN_STEP_KINDS,
  AUTONOMOUS_PLANNING_SCHEMA_VERSION,
  createPlanningMetadata,
  type AutonomousPlanStepKind,
  type PlanningMetadata,
} from './autonomous-planning-models.js';

export type AutonomousPlanningPolicy = Readonly<{
  schemaVersion: typeof AUTONOMOUS_PLANNING_SCHEMA_VERSION;
  policyId: string;
  allowedStepKinds: readonly AutonomousPlanStepKind[];
  maxSteps: number;
  maxLoopIterations: number;
  maxReplans: number;
  requireApprovalForSideEffects: true;
  minimumScoreForApproval: number;
  metadata: PlanningMetadata;
}>;

export const DEFAULT_AUTONOMOUS_PLANNING_POLICY: AutonomousPlanningPolicy = Object.freeze({
  schemaVersion: AUTONOMOUS_PLANNING_SCHEMA_VERSION,
  policyId: 'autonomous.planning.policy.default',
  allowedStepKinds: AUTONOMOUS_PLAN_STEP_KINDS,
  maxSteps: 32,
  maxLoopIterations: 3,
  maxReplans: 3,
  requireApprovalForSideEffects: true,
  minimumScoreForApproval: 70,
  metadata: createPlanningMetadata({ builtIn: true }),
});

export type AutonomousPlanningPolicyOverrides = Partial<Omit<AutonomousPlanningPolicy, 'allowedStepKinds' | 'requireApprovalForSideEffects' | 'metadata'>> & {
  allowedStepKinds?: readonly AutonomousPlanStepKind[];
  requireApprovalForSideEffects?: true;
  metadata?: PlanningMetadata;
};

export const createAutonomousPlanningPolicy = (
  overrides: AutonomousPlanningPolicyOverrides = Object.freeze({}),
): AutonomousPlanningPolicy => Object.freeze({
  ...DEFAULT_AUTONOMOUS_PLANNING_POLICY,
  ...overrides,
  allowedStepKinds: Object.freeze([...(overrides.allowedStepKinds ?? DEFAULT_AUTONOMOUS_PLANNING_POLICY.allowedStepKinds)]),
  requireApprovalForSideEffects: true,
  metadata: createPlanningMetadata(overrides.metadata ?? DEFAULT_AUTONOMOUS_PLANNING_POLICY.metadata),
});
