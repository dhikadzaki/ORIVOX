import {
  createMemoryLifecycleError,
  createMemoryMetadata,
  type MemoryLifecycleError,
  type MemoryMetadata,
  type MemoryRecord,
} from './memory-lifecycle-models.js';
import { validateMemoryRecord } from './memory-lifecycle-validation.js';

export type MemoryRepositoryResult<TValue = MemoryRecord> = Readonly<{
  ok: boolean;
  value?: TValue;
  values: readonly TValue[];
  errors: readonly MemoryLifecycleError[];
  metadata: MemoryMetadata;
}>;

export type MemoryRepositoryCommitWrite = Readonly<
  | { action: 'create'; record: MemoryRecord }
  | { action: 'update'; record: MemoryRecord; expectedVersion: number }
>;

export type MemoryRecordRepository = Readonly<{
  create(record: MemoryRecord): MemoryRepositoryResult;
  read(recordId: string): MemoryRepositoryResult;
  update(record: MemoryRecord, expectedVersion: number): MemoryRepositoryResult;
  commit(writes: readonly MemoryRepositoryCommitWrite[]): MemoryRepositoryResult;
  list(): MemoryRepositoryResult;
  clear(): MemoryRepositoryResult;
}>;

const cloneRecord = (record: MemoryRecord): MemoryRecord => structuredClone(record) as MemoryRecord;

const repositoryResult = <TValue>(details: Partial<MemoryRepositoryResult<TValue>> = {}): MemoryRepositoryResult<TValue> => Object.freeze({
  ok: details.ok ?? (details.errors === undefined || details.errors.length === 0),
  ...(details.value === undefined ? {} : { value: details.value }),
  values: Object.freeze([...(details.values ?? [])]),
  errors: Object.freeze([...(details.errors ?? [])]),
  metadata: createMemoryMetadata(details.metadata),
});

const sortRecords = (records: readonly MemoryRecord[]): readonly MemoryRecord[] =>
  Object.freeze([...records].sort((left, right) => left.recordId.localeCompare(right.recordId)));

const cloneRecords = (records: readonly MemoryRecord[]): readonly MemoryRecord[] => records.map(cloneRecord);

export const createInMemoryMemoryRecordRepository = (initialRecords: readonly MemoryRecord[] = []): MemoryRecordRepository => {
  let records = sortRecords(initialRecords.map(cloneRecord));
  const commit = (writes: readonly MemoryRepositoryCommitWrite[]): MemoryRepositoryResult => {
    const errors: MemoryLifecycleError[] = [];
    const seenRecordIds = new Set<string>();
    for (const write of writes) {
      const validation = validateMemoryRecord(write.record);
      if (!validation.valid) errors.push(...validation.errors);
      if (seenRecordIds.has(write.record.recordId)) errors.push(createMemoryLifecycleError('MEMORY_DUPLICATE_WRITE', 'Atomic memory commit contains duplicate record writes.'));
      seenRecordIds.add(write.record.recordId);
    }
    if (errors.length > 0) return repositoryResult({ ok: false, values: cloneRecords(records), errors });

    for (const write of writes) {
      const current = records.find((item) => item.recordId === write.record.recordId);
      if (write.action === 'create' && current !== undefined) errors.push(createMemoryLifecycleError('MEMORY_DUPLICATE_RECORD', 'Memory record already exists.'));
      if (write.action === 'update' && current === undefined) errors.push(createMemoryLifecycleError('MEMORY_RECORD_NOT_FOUND', 'Memory record was not found.'));
      if (write.action === 'update' && current !== undefined && current.version !== write.expectedVersion) errors.push(createMemoryLifecycleError('MEMORY_CONCURRENCY_CONFLICT', 'Memory record version does not match expected version.'));
    }
    if (errors.length > 0) return repositoryResult({ ok: false, values: cloneRecords(records), errors });

    let nextRecords = [...records].map(cloneRecord);
    for (const write of writes) {
      if (write.action === 'create') nextRecords.push(cloneRecord(write.record));
      else nextRecords = nextRecords.map((record) => record.recordId === write.record.recordId ? cloneRecord(write.record) : record);
    }
    records = sortRecords(nextRecords);
    return repositoryResult({ value: writes.length === 1 ? cloneRecord(writes[0].record) : undefined, values: cloneRecords(records) });
  };
  return Object.freeze({
    create: (record): MemoryRepositoryResult => {
      const stored = commit(Object.freeze([{ action: 'create', record }]));
      return stored.value === undefined ? repositoryResult({ ok: stored.ok, values: stored.values, errors: stored.errors }) : stored;
    },
    read: (recordId): MemoryRepositoryResult => {
      const record = records.find((item) => item.recordId === recordId);
      if (record === undefined) return repositoryResult({ ok: false, values: cloneRecords(records), errors: Object.freeze([createMemoryLifecycleError('MEMORY_RECORD_NOT_FOUND', 'Memory record was not found.')]) });
      return repositoryResult({ value: cloneRecord(record), values: cloneRecords(records) });
    },
    update: (record, expectedVersion): MemoryRepositoryResult => {
      const stored = commit(Object.freeze([{ action: 'update', record, expectedVersion }]));
      return stored.value === undefined ? repositoryResult({ ok: stored.ok, values: stored.values, errors: stored.errors }) : stored;
    },
    commit,
    list: (): MemoryRepositoryResult => repositoryResult({ values: cloneRecords(records) }),
    clear: (): MemoryRepositoryResult => {
      records = Object.freeze([]);
      return repositoryResult({ values: records });
    },
  });
};
