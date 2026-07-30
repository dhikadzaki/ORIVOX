export const DURABLE_EXECUTION_SCHEMA_VERSION = '1.0';

export type DurableExecutionStatus =
  | 'pending'
  | 'queued'
  | 'running'
  | 'waiting'
  | 'waiting_for_approval'
  | 'paused'
  | 'retrying'
  | 'completed'
  | 'failed'
  | 'cancelled'
  | 'compensating'
  | 'compensated';

export const DURABLE_EXECUTION_STATUSES = Object.freeze([
  'pending',
  'queued',
  'running',
  'waiting',
  'waiting_for_approval',
  'paused',
  'retrying',
  'completed',
  'failed',
  'cancelled',
  'compensating',
  'compensated',
] as const satisfies readonly DurableExecutionStatus[]);

export const isDurableExecutionStatus = (value: unknown): value is DurableExecutionStatus =>
  typeof value === 'string' && DURABLE_EXECUTION_STATUSES.includes(value as DurableExecutionStatus);

export type DurableExecutionMetadataValue = string | number | boolean | null;
export type DurableExecutionMetadata = Readonly<Record<string, DurableExecutionMetadataValue>>;

export const createDurableExecutionMetadata = (metadata: DurableExecutionMetadata = Object.freeze({})): DurableExecutionMetadata =>
  Object.freeze({ ...metadata });

export const isDurableExecutionMetadata = (value: unknown): value is DurableExecutionMetadata => {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  return Object.entries(value as Readonly<Record<string, unknown>>).every(([key, nested]) =>
    key.trim().length > 0 && (nested === null || typeof nested === 'string' || typeof nested === 'boolean' || (typeof nested === 'number' && Number.isFinite(nested)))
  );
};

export type RetryBackoffStrategy = 'none' | 'fixed' | 'exponential';

export type DurableRetryPolicy = Readonly<{
  maxAttempts: number;
  backoffStrategy: RetryBackoffStrategy;
  baseDelayMs: number;
  maxDelayMs: number;
  jitter: false;
  retryableErrorCodes: readonly string[];
}>;

export const DEFAULT_DURABLE_RETRY_POLICY: DurableRetryPolicy = Object.freeze({
  maxAttempts: 3,
  backoffStrategy: 'fixed',
  baseDelayMs: 100,
  maxDelayMs: 1_000,
  jitter: false,
  retryableErrorCodes: Object.freeze(['WORKFLOW_STEP_FAILED', 'TOOL_TIMEOUT', 'PROVIDER_UNAVAILABLE']),
});

export type WorkflowStepDefinition = Readonly<{
  stepId: string;
  title: string;
  dependsOn: readonly string[];
  sideEffect: boolean;
  timeoutMs?: number;
  retryPolicy?: DurableRetryPolicy;
  compensationStepId?: string;
  metadata: DurableExecutionMetadata;
}>;

export type WorkflowDefinition = Readonly<{
  schemaVersion: typeof DURABLE_EXECUTION_SCHEMA_VERSION;
  workflowId: string;
  version: string;
  title: string;
  steps: readonly WorkflowStepDefinition[];
  metadata: DurableExecutionMetadata;
}>;

export type WorkflowStepInstance = Readonly<{
  stepId: string;
  status: DurableExecutionStatus;
  attempt: number;
  leaseOwner?: string;
  leaseExpiresAt?: string;
  startedAt?: string;
  completedAt?: string;
  checkpointId?: string;
  metadata: DurableExecutionMetadata;
}>;

export type DurableExecutionEventType =
  | 'workflow.execution.started'
  | 'workflow.execution.transitioned'
  | 'workflow.step.claimed'
  | 'workflow.step.completed'
  | 'workflow.step.failed'
  | 'workflow.checkpoint.saved'
  | 'workflow.execution.replayed'
  | 'workflow.compensation.recorded'
  | 'workflow.idempotency.reused';

export type DurableExecutionEvent = Readonly<{
  eventId: string;
  executionId: string;
  sequence: number;
  eventType: DurableExecutionEventType;
  status: DurableExecutionStatus;
  safeSummary: string;
  timestamp: string;
  metadata: DurableExecutionMetadata;
}>;

export type ExecutionCheckpoint = Readonly<{
  checkpointId: string;
  executionId: string;
  sequence: number;
  status: DurableExecutionStatus;
  stepId?: string;
  checksum: string;
  payload: DurableExecutionMetadata;
  timestamp: string;
  metadata: DurableExecutionMetadata;
}>;

export type IdempotencyRecord = Readonly<{
  idempotencyKey: string;
  executionId: string;
  resultStatus: DurableExecutionStatus;
  resultVersion: number;
  metadata: DurableExecutionMetadata;
}>;

export type DurableExecutionState = Readonly<{
  schemaVersion: typeof DURABLE_EXECUTION_SCHEMA_VERSION;
  executionId: string;
  workflowInstanceId: string;
  workflowId: string;
  workflowVersion: string;
  sessionId?: string;
  status: DurableExecutionStatus;
  version: number;
  createdAt: string;
  updatedAt: string;
  workflow: WorkflowDefinition;
  steps: readonly WorkflowStepInstance[];
  events: readonly DurableExecutionEvent[];
  checkpoints: readonly ExecutionCheckpoint[];
  metadata: DurableExecutionMetadata;
}>;

export type DurableExecutionError = Readonly<{
  code: string;
  message: string;
  retryable: boolean;
  severity: 'info' | 'warning' | 'error' | 'critical';
  metadata: DurableExecutionMetadata;
}>;

export type DurableExecutionWarning = Readonly<{
  code: string;
  message: string;
  severity: 'info' | 'warning';
  metadata: DurableExecutionMetadata;
}>;

export type DurableExecutionResult<TValue = DurableExecutionState> = Readonly<{
  ok: boolean;
  value?: TValue;
  state?: DurableExecutionState;
  warnings: readonly DurableExecutionWarning[];
  errors: readonly DurableExecutionError[];
  metadata: DurableExecutionMetadata;
}>;

export const createDurableExecutionError = (
  code: string,
  message: string,
  metadata: DurableExecutionMetadata = Object.freeze({}),
  retryable = false,
): DurableExecutionError => Object.freeze({
  code,
  message,
  retryable,
  severity: 'error',
  metadata: createDurableExecutionMetadata(metadata),
});

export const createDurableExecutionWarning = (
  code: string,
  message: string,
  metadata: DurableExecutionMetadata = Object.freeze({}),
): DurableExecutionWarning => Object.freeze({
  code,
  message,
  severity: 'warning',
  metadata: createDurableExecutionMetadata(metadata),
});

const sanitizeSegment = (value: string): string => {
  const normalized = value.trim().toLowerCase().replace(/[^a-z0-9]+/gu, '.').replace(/^\.+|\.+$/gu, '');
  return normalized.length > 0 ? normalized : 'ref';
};

export const deterministicWorkflowId = (scope: string, name: string): string =>
  `workflow.${sanitizeSegment(scope)}.${sanitizeSegment(name)}`;

export const deterministicWorkflowInstanceId = (workflowId: string, stableIndex: number): string => {
  if (!Number.isInteger(stableIndex) || stableIndex < 0) throw new Error('stableIndex must be a non-negative integer');
  return `workflow.instance.${sanitizeSegment(workflowId)}.${stableIndex.toString().padStart(6, '0')}`;
};

export const deterministicDurableExecutionId = (workflowInstanceId: string, stableIndex: number): string => {
  if (!Number.isInteger(stableIndex) || stableIndex < 0) throw new Error('stableIndex must be a non-negative integer');
  return `durable.execution.${sanitizeSegment(workflowInstanceId)}.${stableIndex.toString().padStart(6, '0')}`;
};

export const deterministicDurableEventId = (executionId: string, sequence: number): string => {
  if (!Number.isInteger(sequence) || sequence < 0) throw new Error('sequence must be a non-negative integer');
  return `durable.event.${sanitizeSegment(executionId)}.${sequence.toString().padStart(6, '0')}`;
};

export const deterministicCheckpointId = (executionId: string, sequence: number): string => {
  if (!Number.isInteger(sequence) || sequence < 0) throw new Error('sequence must be a non-negative integer');
  return `durable.checkpoint.${sanitizeSegment(executionId)}.${sequence.toString().padStart(6, '0')}`;
};
