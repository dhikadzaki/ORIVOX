import { checksumPayload } from './checksum.js';
import { validateDurableExecutionTransition } from './lifecycle.js';
import {
  DURABLE_EXECUTION_SCHEMA_VERSION,
  createDurableExecutionError,
  createDurableExecutionMetadata,
  deterministicCheckpointId,
  deterministicDurableEventId,
  type DurableExecutionEvent,
  type DurableExecutionMetadata,
  type DurableExecutionResult,
  type DurableExecutionState,
  type DurableExecutionStatus,
  type ExecutionCheckpoint,
  type WorkflowDefinition,
  type WorkflowStepInstance,
} from './models.js';
import { createInMemoryDurableExecutionRepository, createInMemoryIdempotencyRepository, type DurableExecutionRepository, type IdempotencyRepository } from './repository.js';
import { recoverDurableExecutionFromCheckpoint, replayDurableExecution, type DurableReplayResult } from './replay.js';
import { validateDurableExecutionState, validateWorkflowDefinition } from './validation.js';

export type StartDurableExecutionInput = Readonly<{
  executionId: string;
  workflowInstanceId: string;
  workflow: WorkflowDefinition;
  timestamp: string;
  sessionId?: string;
  idempotencyKey?: string;
  metadata?: DurableExecutionMetadata;
}>;

export type SaveDurableCheckpointInput = Readonly<{
  executionId: string;
  timestamp: string;
  stepId?: string;
  payload: DurableExecutionMetadata;
  metadata?: DurableExecutionMetadata;
}>;

export type DurableExecutionService = Readonly<{
  startExecution(input: StartDurableExecutionInput): DurableExecutionResult;
  readExecution(executionId: string): DurableExecutionResult;
  transitionExecution(executionId: string, to: DurableExecutionStatus, timestamp: string, safeSummary?: string, metadata?: DurableExecutionMetadata): DurableExecutionResult;
  pauseExecution(executionId: string, timestamp: string): DurableExecutionResult;
  resumeExecution(executionId: string, timestamp: string): DurableExecutionResult;
  cancelExecution(executionId: string, timestamp: string): DurableExecutionResult;
  failExecution(executionId: string, timestamp: string): DurableExecutionResult;
  completeExecution(executionId: string, timestamp: string): DurableExecutionResult;
  claimStep(executionId: string, stepId: string, workerId: string, leaseExpiresAt: string, timestamp: string): DurableExecutionResult<WorkflowStepInstance>;
  saveCheckpoint(input: SaveDurableCheckpointInput): DurableExecutionResult<ExecutionCheckpoint>;
  recoverFromLatestCheckpoint(executionId: string): DurableExecutionResult<ExecutionCheckpoint>;
  replayExecution(executionId: string): DurableReplayResult;
  listExecutions(): readonly DurableExecutionState[];
}>;

const result = <TValue>(details: Partial<DurableExecutionResult<TValue>> = {}): DurableExecutionResult<TValue> => Object.freeze({
  ok: details.ok ?? (details.errors === undefined || details.errors.length === 0),
  ...(details.value === undefined ? {} : { value: details.value }),
  ...(details.state === undefined ? {} : { state: details.state }),
  warnings: Object.freeze([...(details.warnings ?? [])]),
  errors: Object.freeze([...(details.errors ?? [])]),
  metadata: createDurableExecutionMetadata(details.metadata),
});

const eventFor = (state: DurableExecutionState, eventType: DurableExecutionEvent['eventType'], status: DurableExecutionStatus, timestamp: string, safeSummary: string, metadata: DurableExecutionMetadata): DurableExecutionEvent => {
  const sequence = state.events.length + 1;
  return Object.freeze({
    eventId: deterministicDurableEventId(state.executionId, sequence),
    executionId: state.executionId,
    sequence,
    eventType,
    status,
    safeSummary,
    timestamp,
    metadata: createDurableExecutionMetadata(metadata),
  });
};

const initialSteps = (workflow: WorkflowDefinition): readonly WorkflowStepInstance[] => Object.freeze(workflow.steps.map((step) => Object.freeze({
  stepId: step.stepId,
  status: 'pending' as const,
  attempt: 0,
  metadata: Object.freeze({}),
})));

export const createDurableExecutionService = (
  repository: DurableExecutionRepository = createInMemoryDurableExecutionRepository(),
  idempotency: IdempotencyRepository = createInMemoryIdempotencyRepository(),
): DurableExecutionService => {
  const read = (executionId: string): DurableExecutionState | undefined => repository.read(executionId).value;

  const update = (state: DurableExecutionState, expectedVersion: number): DurableExecutionResult => {
    const validation = validateDurableExecutionState(state);
    if (!validation.valid) return result({ ok: false, state, warnings: validation.warnings, errors: validation.errors });
    const stored = repository.update(state, expectedVersion);
    return result({ ok: stored.ok, state: stored.value ?? state, value: stored.value ?? state, errors: stored.errors });
  };

  const transition = (executionId: string, to: DurableExecutionStatus, timestamp: string, safeSummary = `Execution ${to}.`, metadata: DurableExecutionMetadata = Object.freeze({})): DurableExecutionResult => {
    const current = read(executionId);
    if (current === undefined) return result({ ok: false, errors: Object.freeze([createDurableExecutionError('WORKFLOW_NOT_FOUND', 'Execution was not found.')]) });
    const lifecycle = validateDurableExecutionTransition({ executionId, from: current.status, to });
    if (!lifecycle.valid) return result({ ok: false, state: current, errors: lifecycle.errors });
    const nextEvent = eventFor(current, 'workflow.execution.transitioned', to, timestamp, safeSummary, metadata);
    const nextState: DurableExecutionState = Object.freeze({
      ...current,
      status: to,
      version: current.version + 1,
      updatedAt: timestamp,
      events: Object.freeze([...current.events, nextEvent]),
    });
    return update(nextState, current.version);
  };

  const service: DurableExecutionService = Object.freeze({
    startExecution: (input): DurableExecutionResult => {
      if (input.idempotencyKey !== undefined) {
        const existing = idempotency.read(input.idempotencyKey).value;
        if (existing !== undefined) {
          const previous = read(existing.executionId);
          if (previous !== undefined) return result({ ok: true, value: previous, state: previous, metadata: Object.freeze({ idempotencyReused: true }) });
        }
      }
      const workflowValidation = validateWorkflowDefinition(input.workflow);
      if (!workflowValidation.valid) return result({ ok: false, warnings: workflowValidation.warnings, errors: workflowValidation.errors });
      const baseState: DurableExecutionState = Object.freeze({
        schemaVersion: DURABLE_EXECUTION_SCHEMA_VERSION,
        executionId: input.executionId,
        workflowInstanceId: input.workflowInstanceId,
        workflowId: input.workflow.workflowId,
        workflowVersion: input.workflow.version,
        ...(input.sessionId === undefined ? {} : { sessionId: input.sessionId }),
        status: 'running',
        version: 1,
        createdAt: input.timestamp,
        updatedAt: input.timestamp,
        workflow: input.workflow,
        steps: initialSteps(input.workflow),
        events: Object.freeze([]),
        checkpoints: Object.freeze([]),
        metadata: createDurableExecutionMetadata(input.metadata),
      });
      const firstEvent = eventFor(baseState, 'workflow.execution.started', 'running', input.timestamp, 'Execution started.', Object.freeze({ workflowId: input.workflow.workflowId }));
      const state: DurableExecutionState = Object.freeze({ ...baseState, events: Object.freeze([firstEvent]) });
      const validation = validateDurableExecutionState(state);
      if (!validation.valid) return result({ ok: false, state, warnings: validation.warnings, errors: validation.errors });
      const stored = repository.create(state);
      if (stored.ok && input.idempotencyKey !== undefined) idempotency.create(Object.freeze({ idempotencyKey: input.idempotencyKey, executionId: state.executionId, resultStatus: state.status, resultVersion: state.version, metadata: Object.freeze({}) }));
      return result({ ok: stored.ok, value: stored.value ?? state, state: stored.value ?? state, errors: stored.errors });
    },
    readExecution: (executionId): DurableExecutionResult => {
      const state = read(executionId);
      if (state === undefined) return result({ ok: false, errors: Object.freeze([createDurableExecutionError('WORKFLOW_NOT_FOUND', 'Execution was not found.')]) });
      return result({ ok: true, value: state, state });
    },
    transitionExecution: transition,
    pauseExecution: (executionId, timestamp): DurableExecutionResult => transition(executionId, 'paused', timestamp, 'Execution paused.'),
    resumeExecution: (executionId, timestamp): DurableExecutionResult => transition(executionId, 'running', timestamp, 'Execution resumed.'),
    cancelExecution: (executionId, timestamp): DurableExecutionResult => transition(executionId, 'cancelled', timestamp, 'Execution cancelled.'),
    failExecution: (executionId, timestamp): DurableExecutionResult => transition(executionId, 'failed', timestamp, 'Execution failed.'),
    completeExecution: (executionId, timestamp): DurableExecutionResult => transition(executionId, 'completed', timestamp, 'Execution completed.'),
    claimStep: (executionId, stepId, workerId, leaseExpiresAt, timestamp): DurableExecutionResult<WorkflowStepInstance> => {
      const current = read(executionId);
      if (current === undefined) return result({ ok: false, errors: Object.freeze([createDurableExecutionError('WORKFLOW_NOT_FOUND', 'Execution was not found.')]) });
      if (current.status !== 'running') return result({ ok: false, state: current, errors: Object.freeze([createDurableExecutionError('WORKFLOW_INVALID_STATE', 'Only running executions can claim steps.')]) });
      const target = current.steps.find((step) => step.stepId === stepId);
      if (target === undefined) return result({ ok: false, state: current, errors: Object.freeze([createDurableExecutionError('WORKFLOW_STEP_NOT_FOUND', 'Step was not found.')]) });
      if (target.leaseOwner !== undefined) return result({ ok: false, state: current, errors: Object.freeze([createDurableExecutionError('CONCURRENCY_CONFLICT', 'Step is already leased.')]) });
      const claimed: WorkflowStepInstance = Object.freeze({ ...target, status: 'running', attempt: target.attempt + 1, leaseOwner: workerId, leaseExpiresAt, startedAt: timestamp });
      const event = eventFor(current, 'workflow.step.claimed', current.status, timestamp, 'Step claimed.', Object.freeze({ stepId, workerId }));
      const nextState: DurableExecutionState = Object.freeze({ ...current, version: current.version + 1, updatedAt: timestamp, steps: Object.freeze(current.steps.map((step) => step.stepId === stepId ? claimed : step)), events: Object.freeze([...current.events, event]) });
      const stored = update(nextState, current.version);
      return result({ ok: stored.ok, value: claimed, state: stored.state, warnings: stored.warnings, errors: stored.errors });
    },
    saveCheckpoint: (input): DurableExecutionResult<ExecutionCheckpoint> => {
      const current = read(input.executionId);
      if (current === undefined) return result({ ok: false, errors: Object.freeze([createDurableExecutionError('WORKFLOW_NOT_FOUND', 'Execution was not found.')]) });
      const sequence = current.checkpoints.length + 1;
      const checkpoint: ExecutionCheckpoint = Object.freeze({
        checkpointId: deterministicCheckpointId(current.executionId, sequence),
        executionId: current.executionId,
        sequence,
        status: current.status,
        ...(input.stepId === undefined ? {} : { stepId: input.stepId }),
        checksum: checksumPayload(input.payload),
        payload: createDurableExecutionMetadata(input.payload),
        timestamp: input.timestamp,
        metadata: createDurableExecutionMetadata(input.metadata),
      });
      const event = eventFor(current, 'workflow.checkpoint.saved', current.status, input.timestamp, 'Checkpoint saved.', Object.freeze({ checkpointId: checkpoint.checkpointId }));
      const nextState: DurableExecutionState = Object.freeze({ ...current, version: current.version + 1, updatedAt: input.timestamp, checkpoints: Object.freeze([...current.checkpoints, checkpoint]), events: Object.freeze([...current.events, event]) });
      const stored = update(nextState, current.version);
      return result({ ok: stored.ok, value: checkpoint, state: stored.state, warnings: stored.warnings, errors: stored.errors });
    },
    recoverFromLatestCheckpoint: (executionId): DurableExecutionResult<ExecutionCheckpoint> => {
      const current = read(executionId);
      if (current === undefined) return result({ ok: false, errors: Object.freeze([createDurableExecutionError('WORKFLOW_NOT_FOUND', 'Execution was not found.')]) });
      return recoverDurableExecutionFromCheckpoint(current);
    },
    replayExecution: (executionId): DurableReplayResult => {
      const current = read(executionId);
      if (current === undefined) return Object.freeze({ ok: false, replayedEvents: Object.freeze([]), warnings: Object.freeze([]), errors: Object.freeze([createDurableExecutionError('WORKFLOW_NOT_FOUND', 'Execution was not found.')]), metadata: Object.freeze({}) });
      return replayDurableExecution(current);
    },
    listExecutions: (): readonly DurableExecutionState[] => Object.freeze([...repository.list().values]),
  });
  return service;
};

export const durableExecutionService = createDurableExecutionService();
