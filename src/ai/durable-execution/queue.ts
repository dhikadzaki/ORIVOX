import {
  createDurableExecutionError,
  createDurableExecutionMetadata,
  isDurableExecutionMetadata,
  type DurableExecutionError,
  type DurableExecutionMetadata,
} from './models.js';
import { validateDurableSerialization } from './validation.js';

export type DurableQueuedExecution = Readonly<{
  executionId: string;
  workflowInstanceId: string;
  workflowId: string;
  workflowVersion: string;
  enqueuedAt: string;
  availableAt?: string;
  priority: number;
  attempts: number;
  metadata: DurableExecutionMetadata;
}>;

export type DurableWorkerLease = DurableQueuedExecution & Readonly<{
  workerId: string;
  claimedAt: string;
  leaseExpiresAt: string;
}>;

export type EnqueueDurableExecutionInput = Readonly<{
  executionId: string;
  workflowInstanceId: string;
  workflowId: string;
  workflowVersion: string;
  enqueuedAt: string;
  availableAt?: string;
  priority?: number;
  metadata?: DurableExecutionMetadata;
}>;

export type ClaimDurableExecutionInput = Readonly<{
  workerId: string;
  claimedAt: string;
  leaseExpiresAt: string;
}>;

export type DurableQueueResult<TValue = DurableQueuedExecution> = Readonly<{
  ok: boolean;
  value?: TValue;
  values: readonly TValue[];
  errors: readonly DurableExecutionError[];
  metadata: DurableExecutionMetadata;
}>;

export type DurableExecutionQueuePort = Readonly<{
  enqueue(input: EnqueueDurableExecutionInput): DurableQueueResult<DurableQueuedExecution>;
  claimNext(input: ClaimDurableExecutionInput): DurableQueueResult<DurableWorkerLease>;
  completeLease(executionId: string, workerId: string): DurableQueueResult<DurableWorkerLease>;
  releaseLease(executionId: string, workerId: string): DurableQueueResult<DurableQueuedExecution>;
  listQueued(): readonly DurableQueuedExecution[];
  listLeased(): readonly DurableWorkerLease[];
}>;

export type DurableExecutionWorkerPort = Readonly<{
  workerId: string;
  claimNext(claimedAt: string, leaseExpiresAt: string): DurableQueueResult<DurableWorkerLease>;
  complete(executionId: string): DurableQueueResult<DurableWorkerLease>;
  release(executionId: string): DurableQueueResult<DurableQueuedExecution>;
}>;

const queueResult = <TValue>(details: Partial<DurableQueueResult<TValue>> = {}): DurableQueueResult<TValue> => Object.freeze({
  ok: details.ok ?? (details.errors === undefined || details.errors.length === 0),
  ...(details.value === undefined ? {} : { value: details.value }),
  values: Object.freeze([...(details.values ?? [])]),
  errors: Object.freeze([...(details.errors ?? [])]),
  metadata: createDurableExecutionMetadata(details.metadata),
});

const compareQueuedExecutions = (left: DurableQueuedExecution, right: DurableQueuedExecution): number => {
  const priority = right.priority - left.priority;
  if (priority !== 0) return priority;
  const enqueued = left.enqueuedAt.localeCompare(right.enqueuedAt);
  if (enqueued !== 0) return enqueued;
  return left.executionId.localeCompare(right.executionId);
};

const compareWorkerLeases = (left: DurableWorkerLease, right: DurableWorkerLease): number => {
  const claimed = left.claimedAt.localeCompare(right.claimedAt);
  if (claimed !== 0) return claimed;
  return left.executionId.localeCompare(right.executionId);
};

const requiredString = (value: string, field: string, errors: DurableExecutionError[]): void => {
  if (value.trim().length === 0) errors.push(createDurableExecutionError('WORKFLOW_QUEUE_FIELD_REQUIRED', `${field} is required.`));
};

const validateEnqueueInput = (input: EnqueueDurableExecutionInput): readonly DurableExecutionError[] => {
  const errors: DurableExecutionError[] = [];
  requiredString(input.executionId, 'executionId', errors);
  requiredString(input.workflowInstanceId, 'workflowInstanceId', errors);
  requiredString(input.workflowId, 'workflowId', errors);
  requiredString(input.workflowVersion, 'workflowVersion', errors);
  requiredString(input.enqueuedAt, 'enqueuedAt', errors);
  if (input.availableAt !== undefined) requiredString(input.availableAt, 'availableAt', errors);
  if (input.priority !== undefined && (!Number.isInteger(input.priority) || input.priority < 0)) errors.push(createDurableExecutionError('WORKFLOW_QUEUE_PRIORITY_INVALID', 'priority must be a non-negative integer.'));
  if (input.metadata !== undefined && !isDurableExecutionMetadata(input.metadata)) errors.push(createDurableExecutionError('WORKFLOW_QUEUE_METADATA_INVALID', 'metadata is invalid.'));
  const serialization = validateDurableSerialization(input);
  return Object.freeze([...errors, ...serialization.errors]);
};

const validateClaimInput = (input: ClaimDurableExecutionInput): readonly DurableExecutionError[] => {
  const errors: DurableExecutionError[] = [];
  requiredString(input.workerId, 'workerId', errors);
  requiredString(input.claimedAt, 'claimedAt', errors);
  requiredString(input.leaseExpiresAt, 'leaseExpiresAt', errors);
  const serialization = validateDurableSerialization(input);
  return Object.freeze([...errors, ...serialization.errors]);
};

const toQueuedExecution = (input: EnqueueDurableExecutionInput): DurableQueuedExecution => Object.freeze({
  executionId: input.executionId,
  workflowInstanceId: input.workflowInstanceId,
  workflowId: input.workflowId,
  workflowVersion: input.workflowVersion,
  enqueuedAt: input.enqueuedAt,
  ...(input.availableAt === undefined ? {} : { availableAt: input.availableAt }),
  priority: input.priority ?? 0,
  attempts: 0,
  metadata: createDurableExecutionMetadata(input.metadata),
});

const toQueuedExecutionFromLease = (lease: DurableWorkerLease): DurableQueuedExecution => Object.freeze({
  executionId: lease.executionId,
  workflowInstanceId: lease.workflowInstanceId,
  workflowId: lease.workflowId,
  workflowVersion: lease.workflowVersion,
  enqueuedAt: lease.enqueuedAt,
  ...(lease.availableAt === undefined ? {} : { availableAt: lease.availableAt }),
  priority: lease.priority,
  attempts: lease.attempts,
  metadata: createDurableExecutionMetadata(lease.metadata),
});

export const createInMemoryDurableExecutionQueue = (initialQueued: readonly DurableQueuedExecution[] = []): DurableExecutionQueuePort => {
  let queued = Object.freeze([...initialQueued].sort(compareQueuedExecutions));
  let leased = Object.freeze([] as DurableWorkerLease[]);

  const hasExecution = (executionId: string): boolean => queued.some((item) => item.executionId === executionId) || leased.some((item) => item.executionId === executionId);
  const findLease = (executionId: string, workerId: string): DurableWorkerLease | undefined => leased.find((item) => item.executionId === executionId && item.workerId === workerId);

  return Object.freeze({
    enqueue: (input): DurableQueueResult<DurableQueuedExecution> => {
      const errors = validateEnqueueInput(input);
      if (errors.length > 0) return queueResult({ ok: false, errors });
      if (hasExecution(input.executionId)) return queueResult({ ok: false, errors: Object.freeze([createDurableExecutionError('WORKFLOW_QUEUE_DUPLICATE_EXECUTION', 'Execution is already queued or leased.')]) });
      const item = toQueuedExecution(input);
      queued = Object.freeze([...queued, item].sort(compareQueuedExecutions));
      return queueResult({ value: item, values: queued });
    },
    claimNext: (input): DurableQueueResult<DurableWorkerLease> => {
      const errors = validateClaimInput(input);
      if (errors.length > 0) return queueResult({ ok: false, errors });
      const available = queued
        .filter((item) => item.availableAt === undefined || item.availableAt <= input.claimedAt)
        .sort(compareQueuedExecutions);
      const item = available[0];
      if (item === undefined) return queueResult({ values: leased, metadata: Object.freeze({ claimed: false }) });
      const lease: DurableWorkerLease = Object.freeze({
        ...item,
        attempts: item.attempts + 1,
        workerId: input.workerId,
        claimedAt: input.claimedAt,
        leaseExpiresAt: input.leaseExpiresAt,
      });
      queued = Object.freeze(queued.filter((candidate) => candidate.executionId !== item.executionId));
      leased = Object.freeze([...leased, lease].sort(compareWorkerLeases));
      return queueResult({ value: lease, values: leased, metadata: Object.freeze({ claimed: true }) });
    },
    completeLease: (executionId, workerId): DurableQueueResult<DurableWorkerLease> => {
      const lease = findLease(executionId, workerId);
      if (lease === undefined) return queueResult({ ok: false, values: leased, errors: Object.freeze([createDurableExecutionError('WORKFLOW_QUEUE_LEASE_NOT_FOUND', 'Lease was not found for the worker.')]) });
      leased = Object.freeze(leased.filter((item) => item !== lease));
      return queueResult({ value: lease, values: leased });
    },
    releaseLease: (executionId, workerId): DurableQueueResult<DurableQueuedExecution> => {
      const lease = findLease(executionId, workerId);
      if (lease === undefined) return queueResult({ ok: false, values: queued, errors: Object.freeze([createDurableExecutionError('WORKFLOW_QUEUE_LEASE_NOT_FOUND', 'Lease was not found for the worker.')]) });
      const item = toQueuedExecutionFromLease(lease);
      leased = Object.freeze(leased.filter((candidate) => candidate !== lease));
      queued = Object.freeze([...queued, item].sort(compareQueuedExecutions));
      return queueResult({ value: item, values: queued });
    },
    listQueued: (): readonly DurableQueuedExecution[] => Object.freeze([...queued]),
    listLeased: (): readonly DurableWorkerLease[] => Object.freeze([...leased]),
  });
};

export const createDurableExecutionWorker = (workerId: string, queue: DurableExecutionQueuePort): DurableExecutionWorkerPort => Object.freeze({
  workerId,
  claimNext: (claimedAt, leaseExpiresAt): DurableQueueResult<DurableWorkerLease> => queue.claimNext({ workerId, claimedAt, leaseExpiresAt }),
  complete: (executionId): DurableQueueResult<DurableWorkerLease> => queue.completeLease(executionId, workerId),
  release: (executionId): DurableQueueResult<DurableQueuedExecution> => queue.releaseLease(executionId, workerId),
});
