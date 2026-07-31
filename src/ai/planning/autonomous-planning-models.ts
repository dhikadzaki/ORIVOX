export const AUTONOMOUS_PLANNING_SCHEMA_VERSION = '1.0';

export type AutonomousPlanStatus = 'draft' | 'approved' | 'running' | 'completed' | 'blocked' | 'cancelled' | 'revising';
export type AutonomousPlanStepKind = 'analysis' | 'tool' | 'approval' | 'workflow' | 'validation' | 'communication';

export const AUTONOMOUS_PLAN_STATUSES = Object.freeze([
  'draft',
  'approved',
  'running',
  'completed',
  'blocked',
  'cancelled',
  'revising',
] as const satisfies readonly AutonomousPlanStatus[]);

export const AUTONOMOUS_PLAN_STEP_KINDS = Object.freeze([
  'analysis',
  'tool',
  'approval',
  'workflow',
  'validation',
  'communication',
] as const satisfies readonly AutonomousPlanStepKind[]);

export const isAutonomousPlanStatus = (value: unknown): value is AutonomousPlanStatus =>
  typeof value === 'string' && AUTONOMOUS_PLAN_STATUSES.includes(value as AutonomousPlanStatus);

export const isAutonomousPlanStepKind = (value: unknown): value is AutonomousPlanStepKind =>
  typeof value === 'string' && AUTONOMOUS_PLAN_STEP_KINDS.includes(value as AutonomousPlanStepKind);

export type PlanningMetadataValue = string | number | boolean | null;
export type PlanningMetadata = Readonly<Record<string, PlanningMetadataValue>>;

export const createPlanningMetadata = (metadata: PlanningMetadata = Object.freeze({})): PlanningMetadata =>
  Object.freeze({ ...metadata });

export const isPlanningMetadata = (value: unknown): value is PlanningMetadata => {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  return Object.entries(value as Readonly<Record<string, unknown>>).every(([key, nested]) =>
    key.trim().length > 0 &&
    (nested === null ||
      typeof nested === 'string' ||
      typeof nested === 'boolean' ||
      (typeof nested === 'number' && Number.isFinite(nested))),
  );
};

export type AutonomousPlanStep = Readonly<{
  stepId: string;
  title: string;
  kind: AutonomousPlanStepKind;
  dependsOn: readonly string[];
  sideEffect: boolean;
  requiresApproval: boolean;
  acceptanceCriteria: readonly string[];
  safeSummary: string;
  metadata: PlanningMetadata;
}>;

export type AutonomousPlanScore = Readonly<{
  feasibility: number;
  safety: number;
  completeness: number;
  boundedness: number;
  total: number;
  reasons: readonly string[];
}>;

export type AutonomousPlanRevision = Readonly<{
  revisionId: string;
  version: number;
  parentRevisionId?: string;
  timestamp: string;
  changeSummary: string;
  reasonSummary: string;
  metadata: PlanningMetadata;
}>;

export type AutonomousPlan = Readonly<{
  schemaVersion: typeof AUTONOMOUS_PLANNING_SCHEMA_VERSION;
  planId: string;
  objective: string;
  status: AutonomousPlanStatus;
  version: number;
  revisionId: string;
  createdAt: string;
  updatedAt: string;
  maxIterations: number;
  currentIteration: number;
  steps: readonly AutonomousPlanStep[];
  score: AutonomousPlanScore;
  revisions: readonly AutonomousPlanRevision[];
  metadata: PlanningMetadata;
}>;

export type AutonomousPlanInput = Readonly<{
  planId: string;
  objective: string;
  timestamp: string;
  maxIterations?: number;
  steps: readonly AutonomousPlanStep[];
  metadata: PlanningMetadata;
}>;

export type AutonomousPlanRevisionRequest = Readonly<{
  planId: string;
  timestamp: string;
  reasonSummary: string;
  changeSummary: string;
  objective?: string;
  replacementSteps?: readonly AutonomousPlanStep[];
  metadata: PlanningMetadata;
}>;

export type PlanningError = Readonly<{
  code: string;
  message: string;
  retryable: boolean;
  severity: 'error' | 'critical';
  metadata: PlanningMetadata;
}>;

export type PlanningWarning = Readonly<{
  code: string;
  message: string;
  severity: 'info' | 'warning';
  metadata: PlanningMetadata;
}>;

export type PlanningValidationResult = Readonly<{
  valid: boolean;
  warnings: readonly PlanningWarning[];
  errors: readonly PlanningError[];
}>;

export type PlanningAuditEventType =
  | 'planning.plan.created'
  | 'planning.plan.revised'
  | 'planning.plan.scored'
  | 'planning.workflow.compiled'
  | 'planning.iteration.recorded'
  | 'planning.iteration.blocked'
  | 'planning.replan.blocked'
  | 'planning.state.cleared';

export type PlanningAuditEvent = Readonly<{
  eventId: string;
  planId: string;
  sequence: number;
  eventType: PlanningAuditEventType;
  status: AutonomousPlanStatus;
  timestamp: string;
  safeSummary: string;
  metadata: PlanningMetadata;
}>;

export type PlanningResult<TValue = AutonomousPlan> = Readonly<{
  ok: boolean;
  value?: TValue;
  values: readonly TValue[];
  warnings: readonly PlanningWarning[];
  errors: readonly PlanningError[];
  auditEvents: readonly PlanningAuditEvent[];
  metadata: PlanningMetadata;
}>;

export const createPlanningError = (
  code: string,
  message: string,
  metadata: PlanningMetadata = Object.freeze({}),
  retryable = false,
): PlanningError => Object.freeze({
  code,
  message,
  retryable,
  severity: 'error',
  metadata: createPlanningMetadata(metadata),
});

export const createPlanningWarning = (
  code: string,
  message: string,
  metadata: PlanningMetadata = Object.freeze({}),
): PlanningWarning => Object.freeze({
  code,
  message,
  severity: 'warning',
  metadata: createPlanningMetadata(metadata),
});

const sanitizeSegment = (value: string): string => {
  const normalized = value.trim().toLowerCase().replace(/[^a-z0-9]+/gu, '.').replace(/^\.+|\.+$/gu, '');
  return normalized.length > 0 ? normalized : 'ref';
};

export const deterministicAutonomousPlanRevisionId = (planId: string, version: number): string => {
  if (!Number.isInteger(version) || version < 1) throw new Error('version must be a positive integer');
  return `autonomous.plan.revision.${sanitizeSegment(planId)}.${version.toString().padStart(4, '0')}`;
};

export const deterministicPlanningAuditEventId = (planId: string, sequence: number): string => {
  if (!Number.isInteger(sequence) || sequence < 0) throw new Error('sequence must be a non-negative integer');
  return `planning.audit.${sanitizeSegment(planId)}.${sequence.toString().padStart(6, '0')}`;
};
