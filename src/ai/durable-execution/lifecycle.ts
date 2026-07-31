import { createDurableExecutionError, isDurableExecutionStatus, type DurableExecutionError, type DurableExecutionStatus } from './models.js';

export const DURABLE_ALLOWED_TRANSITIONS = Object.freeze({
  pending: Object.freeze(['queued', 'running', 'cancelled'] as const),
  queued: Object.freeze(['running', 'cancelled'] as const),
  running: Object.freeze(['waiting', 'waiting_for_approval', 'paused', 'retrying', 'completed', 'failed', 'cancelled', 'compensating'] as const),
  waiting: Object.freeze(['running', 'paused', 'failed', 'cancelled'] as const),
  waiting_for_approval: Object.freeze(['running', 'paused', 'failed', 'cancelled'] as const),
  paused: Object.freeze(['running', 'failed', 'cancelled'] as const),
  retrying: Object.freeze(['running', 'failed', 'cancelled'] as const),
  completed: Object.freeze([] as const),
  failed: Object.freeze(['retrying', 'compensating', 'cancelled'] as const),
  cancelled: Object.freeze([] as const),
  compensating: Object.freeze(['compensated', 'failed'] as const),
  compensated: Object.freeze([] as const),
} satisfies Readonly<Record<DurableExecutionStatus, readonly DurableExecutionStatus[]>>);

export const DURABLE_TERMINAL_STATUSES = Object.freeze(['completed', 'cancelled', 'compensated'] as const satisfies readonly DurableExecutionStatus[]);

export const canTransitionDurableExecutionStatus = (from: DurableExecutionStatus, to: DurableExecutionStatus): boolean =>
  from === to || (DURABLE_ALLOWED_TRANSITIONS[from] as readonly DurableExecutionStatus[]).includes(to);

export type DurableLifecycleValidationResult = Readonly<{
  valid: boolean;
  errors: readonly DurableExecutionError[];
}>;

export const validateDurableExecutionTransition = (details: Readonly<{
  executionId: string;
  from: DurableExecutionStatus;
  to: DurableExecutionStatus;
}>): DurableLifecycleValidationResult => {
  const errors: DurableExecutionError[] = [];
  if (details.executionId.trim().length === 0) errors.push(createDurableExecutionError('WORKFLOW_EXECUTION_ID_REQUIRED', 'executionId is required.'));
  if (!isDurableExecutionStatus(details.from)) errors.push(createDurableExecutionError('WORKFLOW_STATUS_FROM_INVALID', 'from status is invalid.'));
  if (!isDurableExecutionStatus(details.to)) errors.push(createDurableExecutionError('WORKFLOW_STATUS_TO_INVALID', 'to status is invalid.'));
  if (!canTransitionDurableExecutionStatus(details.from, details.to)) errors.push(createDurableExecutionError('WORKFLOW_INVALID_STATE', `Transition ${details.from} -> ${details.to} is forbidden.`));
  return Object.freeze({ valid: errors.length === 0, errors: Object.freeze(errors) });
};
