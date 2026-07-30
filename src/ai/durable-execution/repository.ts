import { createDurableExecutionError, type DurableExecutionError, type DurableExecutionMetadata, type DurableExecutionState, type IdempotencyRecord } from './models.js';

export type DurableRepositoryResult<TValue = DurableExecutionState> = Readonly<{
  ok: boolean;
  value?: TValue;
  values: readonly TValue[];
  errors: readonly DurableExecutionError[];
  metadata: DurableExecutionMetadata;
}>;

const repositoryResult = <TValue>(details: Partial<DurableRepositoryResult<TValue>> = {}): DurableRepositoryResult<TValue> => Object.freeze({
  ok: details.ok ?? (details.errors === undefined || details.errors.length === 0),
  ...(details.value === undefined ? {} : { value: details.value }),
  values: Object.freeze([...(details.values ?? [])]),
  errors: Object.freeze([...(details.errors ?? [])]),
  metadata: Object.freeze({ ...(details.metadata ?? {}) }),
});

export type DurableExecutionRepository = Readonly<{
  create(state: DurableExecutionState): DurableRepositoryResult;
  read(executionId: string): DurableRepositoryResult;
  update(state: DurableExecutionState, expectedVersion: number): DurableRepositoryResult;
  list(): DurableRepositoryResult;
}>;

export type IdempotencyRepository = Readonly<{
  create(record: IdempotencyRecord): DurableRepositoryResult<IdempotencyRecord>;
  read(idempotencyKey: string): DurableRepositoryResult<IdempotencyRecord>;
}>;

export const createInMemoryDurableExecutionRepository = (initialStates: readonly DurableExecutionState[] = []): DurableExecutionRepository => {
  let states = Object.freeze([...initialStates].sort((left, right) => left.executionId.localeCompare(right.executionId)));
  const replace = (state: DurableExecutionState): void => {
    states = Object.freeze([...states.filter((item) => item.executionId !== state.executionId), state].sort((left, right) => left.executionId.localeCompare(right.executionId)));
  };
  return Object.freeze({
    create: (state): DurableRepositoryResult => {
      if (states.some((item) => item.executionId === state.executionId)) return repositoryResult({ ok: false, errors: Object.freeze([createDurableExecutionError('WORKFLOW_DUPLICATE_EXECUTION', 'Execution already exists.')]) });
      replace(state);
      return repositoryResult({ value: state, values: states });
    },
    read: (executionId): DurableRepositoryResult => {
      const state = states.find((item) => item.executionId === executionId);
      if (state === undefined) return repositoryResult({ ok: false, errors: Object.freeze([createDurableExecutionError('WORKFLOW_NOT_FOUND', 'Execution was not found.')]) });
      return repositoryResult({ value: state, values: states });
    },
    update: (state, expectedVersion): DurableRepositoryResult => {
      const current = states.find((item) => item.executionId === state.executionId);
      if (current === undefined) return repositoryResult({ ok: false, errors: Object.freeze([createDurableExecutionError('WORKFLOW_NOT_FOUND', 'Execution was not found.')]) });
      if (current.version !== expectedVersion) return repositoryResult({ ok: false, errors: Object.freeze([createDurableExecutionError('CONCURRENCY_CONFLICT', 'Execution version does not match expected version.')]) });
      replace(state);
      return repositoryResult({ value: state, values: states });
    },
    list: (): DurableRepositoryResult => repositoryResult({ values: states }),
  });
};

export const createInMemoryIdempotencyRepository = (initialRecords: readonly IdempotencyRecord[] = []): IdempotencyRepository => {
  let records = Object.freeze([...initialRecords].sort((left, right) => left.idempotencyKey.localeCompare(right.idempotencyKey)));
  return Object.freeze({
    create: (record): DurableRepositoryResult<IdempotencyRecord> => {
      if (records.some((item) => item.idempotencyKey === record.idempotencyKey)) return repositoryResult({ ok: false, errors: Object.freeze([createDurableExecutionError('IDEMPOTENCY_CONFLICT', 'Idempotency key already exists.')]) });
      records = Object.freeze([...records, record].sort((left, right) => left.idempotencyKey.localeCompare(right.idempotencyKey)));
      return repositoryResult({ value: record, values: records });
    },
    read: (idempotencyKey): DurableRepositoryResult<IdempotencyRecord> => {
      const record = records.find((item) => item.idempotencyKey === idempotencyKey);
      if (record === undefined) return repositoryResult({ ok: false, errors: Object.freeze([createDurableExecutionError('IDEMPOTENCY_NOT_FOUND', 'Idempotency key was not found.')]) });
      return repositoryResult({ value: record, values: records });
    },
  });
};
