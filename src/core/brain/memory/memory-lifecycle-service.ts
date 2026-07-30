import type { MemoryCategory, MemoryEntry, MemoryQuery as LegacyMemoryQuery } from '../brain.types.js';
import type { Memory } from './memory.js';
import {
  MEMORY_LIFECYCLE_SCHEMA_VERSION,
  createMemoryLifecycleError,
  createMemoryMetadata,
  deterministicMemoryAuditEventId,
  isMemorySensitivity,
  type MemoryAuditEvent,
  type MemoryAuditEventType,
  type MemoryContextItem,
  type MemoryContextSelection,
  type MemoryContextSelectionInput,
  type MemoryLifecycleResult,
  type MemoryRecord,
  type MemoryRecordStatus,
  type MemoryRecordType,
  type MemorySensitivity,
  type MemoryVerificationStatus,
  type ProposeMemoryInput,
  type MemoryLifecycleQuery,
} from './memory-lifecycle-models.js';
import { DEFAULT_MEMORY_LIFECYCLE_POLICY, memorySensitivityAtMost, type MemoryLifecyclePolicy } from './memory-lifecycle-policy.js';
import { createInMemoryMemoryRecordRepository, type MemoryRecordRepository } from './memory-lifecycle-repository.js';
import { memoryValidationFailure, validateMemoryQuery, validateMemoryRecord, validateMemorySource } from './memory-lifecycle-validation.js';

export type MemoryLifecycleService = Readonly<{
  proposeMemory(input: ProposeMemoryInput): MemoryLifecycleResult;
  acceptMemory(recordId: string, timestamp: string, verification?: Exclude<MemoryVerificationStatus, 'unverified'>): MemoryLifecycleResult;
  rejectMemory(recordId: string, timestamp: string, reason: string): MemoryLifecycleResult;
  verifyMemory(recordId: string, timestamp: string, verification: Exclude<MemoryVerificationStatus, 'unverified'>): MemoryLifecycleResult;
  expireMemory(recordId: string, timestamp: string): MemoryLifecycleResult;
  supersedeMemory(recordId: string, replacement: ProposeMemoryInput): MemoryLifecycleResult;
  deleteMemory(recordId: string, timestamp: string, reason: string): MemoryLifecycleResult;
  readMemory(recordId: string): MemoryLifecycleResult;
  queryMemory(query?: MemoryLifecycleQuery): MemoryLifecycleResult;
  selectMemoryContext(input: MemoryContextSelectionInput): MemoryLifecycleResult<MemoryContextSelection>;
  listAuditEvents(recordId?: string): readonly MemoryAuditEvent[];
  clear(): MemoryLifecycleResult;
}>;

const result = <TValue>(details: Partial<MemoryLifecycleResult<TValue>> = {}): MemoryLifecycleResult<TValue> => Object.freeze({
  ok: details.ok ?? (details.errors === undefined || details.errors.length === 0),
  ...(details.value === undefined ? {} : { value: details.value }),
  values: Object.freeze([...(details.values ?? [])]),
  warnings: Object.freeze([...(details.warnings ?? [])]),
  errors: Object.freeze([...(details.errors ?? [])]),
  auditEvents: Object.freeze([...(details.auditEvents ?? [])]),
  metadata: createMemoryMetadata(details.metadata),
});

const normalize = (value: string): string => value.normalize('NFKC').trim().toLowerCase();

const tokenize = (value: string): readonly string[] => Object.freeze(normalize(value).match(/[\p{L}\p{M}\p{N}]+/gu) ?? []);

const uniqueTags = (tags: readonly string[] = Object.freeze([])): readonly string[] =>
  Object.freeze([...new Set(tags.map((tag) => normalize(tag)).filter((tag) => tag.length > 0))].sort((left, right) => left.localeCompare(right)));

const activeStatuses = Object.freeze(['active'] as const satisfies readonly MemoryRecordStatus[]);

const terminalStatuses: readonly MemoryRecordStatus[] = Object.freeze(['rejected', 'expired', 'superseded', 'deleted'] as const);

const sensitivityAllowedByList = (sensitivity: MemorySensitivity, allowed: readonly MemorySensitivity[]): boolean => allowed.includes(sensitivity);

const eventFor = (events: readonly MemoryAuditEvent[], record: MemoryRecord, eventType: MemoryAuditEventType, timestamp: string, safeSummary: string, metadata = createMemoryMetadata()): MemoryAuditEvent => {
  const sequence = events.filter((event) => event.recordId === record.recordId).length + 1;
  return Object.freeze({
    eventId: deterministicMemoryAuditEventId(record.recordId, sequence),
    recordId: record.recordId,
    sequence,
    eventType,
    status: record.status,
    timestamp,
    safeSummary,
    metadata: createMemoryMetadata(metadata),
  });
};

const contextEventFor = (events: readonly MemoryAuditEvent[], timestamp: string, selectedRecords: number, budgetExhausted: boolean): MemoryAuditEvent => {
  const recordId = 'memory.context.selection';
  const sequence = events.filter((event) => event.recordId === recordId).length + 1;
  return Object.freeze({
    eventId: deterministicMemoryAuditEventId(recordId, sequence),
    recordId,
    sequence,
    eventType: 'memory.context.selected',
    status: 'active',
    timestamp,
    safeSummary: 'Memory context selected.',
    metadata: createMemoryMetadata({ selectedRecords, budgetExhausted }),
  });
};

const toRecord = (input: ProposeMemoryInput): MemoryRecord => Object.freeze({
  schemaVersion: MEMORY_LIFECYCLE_SCHEMA_VERSION,
  recordId: input.recordId,
  type: input.type,
  status: 'proposed',
  source: Object.freeze({
    ...input.source,
    metadata: createMemoryMetadata(input.source.metadata),
  }),
  content: input.content,
  tags: uniqueTags(input.tags),
  sensitivity: input.sensitivity,
  confidence: input.confidence,
  verification: 'unverified',
  createdAt: input.timestamp,
  updatedAt: input.timestamp,
  version: 1,
  ...(input.expiresAt === undefined ? {} : { expiresAt: input.expiresAt }),
  ...(input.supersedesRecordId === undefined ? {} : { supersedesRecordId: input.supersedesRecordId }),
  metadata: createMemoryMetadata(input.metadata),
});

const withUpdate = (record: MemoryRecord, timestamp: string, updates: Partial<MemoryRecord>): MemoryRecord => Object.freeze({
  ...record,
  ...updates,
  updatedAt: timestamp,
  version: record.version + 1,
  metadata: createMemoryMetadata(updates.metadata ?? record.metadata),
});

const shouldIncludeBySensitivity = (record: MemoryRecord, maxSensitivity: MemorySensitivity | undefined): boolean =>
  maxSensitivity === undefined || memorySensitivityAtMost(record.sensitivity, maxSensitivity);

const notExpiredByQuery = (record: MemoryRecord, now: string | undefined): boolean =>
  now === undefined || record.expiresAt === undefined || record.expiresAt > now;

const matchesKeywords = (record: MemoryRecord, keywords: readonly string[] | undefined): boolean => {
  if (keywords === undefined || keywords.length === 0) return true;
  const haystack = normalize(`${record.content} ${record.tags.join(' ')} ${record.source.ref}`);
  return keywords.map(normalize).some((keyword) => haystack.includes(keyword));
};

const relevanceScore = (record: MemoryRecord, keywords: readonly string[] | undefined): number => {
  if (keywords === undefined || keywords.length === 0) return record.confidence;
  const words = tokenize(`${record.content} ${record.tags.join(' ')}`);
  const matches = keywords.map(normalize).filter((keyword) => words.some((word) => word.includes(keyword))).length;
  return matches + record.confidence;
};

const sortForRetrieval = (query: MemoryLifecycleQuery | undefined) => (left: MemoryRecord, right: MemoryRecord): number =>
  relevanceScore(right, query?.keywords) - relevanceScore(left, query?.keywords)
  || right.updatedAt.localeCompare(left.updatedAt)
  || left.recordId.localeCompare(right.recordId);

const legacyCategoryToType = (category: MemoryCategory): MemoryRecordType => {
  if (category === 'project') return 'project';
  if (category === 'history') return 'episodic';
  if (category === 'decision') return 'semantic';
  if (category === 'technology') return 'semantic';
  if (category === 'architecture') return 'semantic';
  return 'semantic';
};

const typeToLegacyCategory = (type: MemoryRecordType, fallback: string | undefined): MemoryCategory => {
  if (fallback === 'architecture' || fallback === 'technology' || fallback === 'domain' || fallback === 'project' || fallback === 'history' || fallback === 'decision') return fallback;
  if (type === 'project') return 'project';
  if (type === 'episodic') return 'history';
  return 'domain';
};

export const createMemoryLifecycleService = (
  repository: MemoryRecordRepository = createInMemoryMemoryRecordRepository(),
  policy: MemoryLifecyclePolicy = DEFAULT_MEMORY_LIFECYCLE_POLICY,
): MemoryLifecycleService => {
  let auditEvents = Object.freeze([] as MemoryAuditEvent[]);
  const appendEvent = (event: MemoryAuditEvent): void => {
    auditEvents = Object.freeze([...auditEvents, event].sort((left, right) => left.recordId.localeCompare(right.recordId) || left.sequence - right.sequence));
  };
  const read = (recordId: string): MemoryRecord | undefined => repository.read(recordId).value;
  const activeCount = (): number => repository.list().values.filter((record) => record.status === 'active').length;
  const transition = (recordId: string, timestamp: string, eventType: MemoryAuditEventType, safeSummary: string, updates: Partial<MemoryRecord>): MemoryLifecycleResult => {
    const current = read(recordId);
    if (current === undefined) return result({ ok: false, errors: Object.freeze([createMemoryLifecycleError('MEMORY_RECORD_NOT_FOUND', 'Memory record was not found.')]) });
    if (terminalStatuses.includes(current.status) && updates.status !== current.status) return result({ ok: false, value: current, values: Object.freeze([current]), errors: Object.freeze([createMemoryLifecycleError('MEMORY_INVALID_STATE', 'Terminal memory records cannot transition to another lifecycle state.')]) });
    const next = withUpdate(current, timestamp, updates);
    const validation = validateMemoryRecord(next);
    if (!validation.valid) return memoryValidationFailure(validation.errors);
    const stored = repository.update(next, current.version);
    if (!stored.ok || stored.value === undefined) return result({ ok: false, value: next, values: Object.freeze([next]), errors: stored.errors });
    const event = eventFor(auditEvents, stored.value, eventType, timestamp, safeSummary, createMemoryMetadata({ version: stored.value.version }));
    appendEvent(event);
    return result({ value: stored.value, values: Object.freeze([stored.value]), auditEvents: Object.freeze([event]) });
  };

  const service: MemoryLifecycleService = Object.freeze({
    proposeMemory: (input): MemoryLifecycleResult => {
      const sourceValidation = validateMemorySource(input.source);
      if (!sourceValidation.valid) return memoryValidationFailure(sourceValidation.errors);
      const record = toRecord(input);
      const validation = validateMemoryRecord(record);
      if (!validation.valid) return memoryValidationFailure(validation.errors);
      if (!policy.allowedSourceKinds.includes(record.source.kind)) return result({ ok: false, value: record, values: Object.freeze([record]), errors: Object.freeze([createMemoryLifecycleError('MEMORY_SOURCE_KIND_DENIED', 'Memory source kind is not allowed by policy.')]) });
      const stored = repository.create(record);
      if (!stored.ok || stored.value === undefined) return result({ ok: false, value: record, values: Object.freeze([record]), errors: stored.errors });
      const event = eventFor(auditEvents, stored.value, 'memory.proposed', input.timestamp, 'Memory candidate proposed.', createMemoryMetadata({ sourceKind: stored.value.source.kind }));
      appendEvent(event);
      return result({ value: stored.value, values: Object.freeze([stored.value]), auditEvents: Object.freeze([event]) });
    },
    acceptMemory: (recordId, timestamp, verification = 'user_confirmed'): MemoryLifecycleResult => {
      const current = read(recordId);
      if (current === undefined) return result({ ok: false, errors: Object.freeze([createMemoryLifecycleError('MEMORY_RECORD_NOT_FOUND', 'Memory record was not found.')]) });
      if (current.status !== 'proposed') return result({ ok: false, value: current, values: Object.freeze([current]), errors: Object.freeze([createMemoryLifecycleError('MEMORY_INVALID_STATE', 'Only proposed memory can be accepted.')]) });
      if (!sensitivityAllowedByList(current.sensitivity, policy.allowedPersistenceSensitivities)) return result({ ok: false, value: current, values: Object.freeze([current]), errors: Object.freeze([createMemoryLifecycleError('MEMORY_SENSITIVITY_DENIED', 'Memory sensitivity is not allowed for persistence.')]) });
      if (current.confidence < policy.minimumConfidenceForActive) return result({ ok: false, value: current, values: Object.freeze([current]), errors: Object.freeze([createMemoryLifecycleError('MEMORY_CONFIDENCE_TOO_LOW', 'Memory confidence is below persistence threshold.')]) });
      if (activeCount() >= policy.maximumActiveRecords) return result({ ok: false, value: current, values: Object.freeze([current]), errors: Object.freeze([createMemoryLifecycleError('MEMORY_ACTIVE_LIMIT_EXCEEDED', 'Maximum active memory record count is reached.')]) });
      return transition(recordId, timestamp, 'memory.accepted', 'Memory candidate accepted.', { status: 'active', verification });
    },
    rejectMemory: (recordId, timestamp, reason): MemoryLifecycleResult => {
      if (reason.trim().length === 0) return result({ ok: false, errors: Object.freeze([createMemoryLifecycleError('MEMORY_REJECTION_REASON_REQUIRED', 'Rejection reason is required.')]) });
      const current = read(recordId);
      if (current === undefined) return result({ ok: false, errors: Object.freeze([createMemoryLifecycleError('MEMORY_RECORD_NOT_FOUND', 'Memory record was not found.')]) });
      if (current.status !== 'proposed') return result({ ok: false, value: current, values: Object.freeze([current]), errors: Object.freeze([createMemoryLifecycleError('MEMORY_INVALID_STATE', 'Only proposed memory can be rejected.')]) });
      return transition(recordId, timestamp, 'memory.rejected', 'Memory candidate rejected.', { status: 'rejected', metadata: createMemoryMetadata({ rejectionReason: reason }) });
    },
    verifyMemory: (recordId, timestamp, verification): MemoryLifecycleResult => transition(recordId, timestamp, 'memory.verified', 'Memory verification updated.', { verification }),
    expireMemory: (recordId, timestamp): MemoryLifecycleResult => transition(recordId, timestamp, 'memory.expired', 'Memory expired.', { status: 'expired' }),
    supersedeMemory: (recordId, replacement): MemoryLifecycleResult => {
      const current = read(recordId);
      if (current === undefined) return result({ ok: false, errors: Object.freeze([createMemoryLifecycleError('MEMORY_RECORD_NOT_FOUND', 'Memory record was not found.')]) });
      if (current.status !== 'active') return result({ ok: false, value: current, values: Object.freeze([current]), errors: Object.freeze([createMemoryLifecycleError('MEMORY_INVALID_STATE', 'Only active memory can be superseded.')]) });
      const replacementInput = { ...replacement, supersedesRecordId: recordId, metadata: createMemoryMetadata({ ...replacement.metadata, supersedesRecordId: recordId }) };
      const sourceValidation = validateMemorySource(replacementInput.source);
      if (!sourceValidation.valid) return memoryValidationFailure(sourceValidation.errors);
      const proposedReplacement = toRecord(replacementInput);
      const proposedValidation = validateMemoryRecord(proposedReplacement);
      if (!proposedValidation.valid) return memoryValidationFailure(proposedValidation.errors);
      if (!policy.allowedSourceKinds.includes(proposedReplacement.source.kind)) return result({ ok: false, value: proposedReplacement, values: Object.freeze([proposedReplacement]), errors: Object.freeze([createMemoryLifecycleError('MEMORY_SOURCE_KIND_DENIED', 'Memory source kind is not allowed by policy.')]) });
      if (!sensitivityAllowedByList(proposedReplacement.sensitivity, policy.allowedPersistenceSensitivities)) return result({ ok: false, value: proposedReplacement, values: Object.freeze([proposedReplacement]), errors: Object.freeze([createMemoryLifecycleError('MEMORY_SENSITIVITY_DENIED', 'Memory sensitivity is not allowed for persistence.')]) });
      if (proposedReplacement.confidence < policy.minimumConfidenceForActive) return result({ ok: false, value: proposedReplacement, values: Object.freeze([proposedReplacement]), errors: Object.freeze([createMemoryLifecycleError('MEMORY_CONFIDENCE_TOO_LOW', 'Memory confidence is below persistence threshold.')]) });
      if (activeCount() > policy.maximumActiveRecords) return result({ ok: false, value: current, values: Object.freeze([current]), errors: Object.freeze([createMemoryLifecycleError('MEMORY_ACTIVE_LIMIT_EXCEEDED', 'Maximum active memory record count is exceeded.')]) });

      const acceptedReplacement = withUpdate(proposedReplacement, replacement.timestamp, { status: 'active', verification: current.verification === 'unverified' ? 'user_confirmed' : current.verification });
      const supersededCurrent = withUpdate(current, replacement.timestamp, { status: 'superseded', supersededByRecordId: acceptedReplacement.recordId });
      const acceptedValidation = validateMemoryRecord(acceptedReplacement);
      if (!acceptedValidation.valid) return memoryValidationFailure(acceptedValidation.errors);
      const supersededValidation = validateMemoryRecord(supersededCurrent);
      if (!supersededValidation.valid) return memoryValidationFailure(supersededValidation.errors);

      const committed = repository.commit(Object.freeze([
        { action: 'update', record: supersededCurrent, expectedVersion: current.version },
        { action: 'create', record: acceptedReplacement },
      ]));
      if (!committed.ok) return result({ ok: false, value: current, values: Object.freeze([current]), errors: committed.errors });
      const storedCurrent = committed.values.find((record) => record.recordId === current.recordId) ?? supersededCurrent;
      const storedReplacement = committed.values.find((record) => record.recordId === acceptedReplacement.recordId) ?? acceptedReplacement;
      const proposedEvent = eventFor(auditEvents, proposedReplacement, 'memory.proposed', replacement.timestamp, 'Memory replacement candidate proposed.', createMemoryMetadata({ sourceKind: proposedReplacement.source.kind, supersedesRecordId: recordId }));
      const acceptedEvent = eventFor([...auditEvents, proposedEvent], storedReplacement, 'memory.accepted', replacement.timestamp, 'Memory replacement candidate accepted.', createMemoryMetadata({ version: storedReplacement.version }));
      const supersededEvent = eventFor([...auditEvents, proposedEvent, acceptedEvent], storedCurrent, 'memory.superseded', replacement.timestamp, 'Memory superseded.', createMemoryMetadata({ version: storedCurrent.version, supersededByRecordId: storedReplacement.recordId }));
      appendEvent(proposedEvent);
      appendEvent(acceptedEvent);
      appendEvent(supersededEvent);
      return result({ value: storedCurrent, values: Object.freeze([storedCurrent, storedReplacement]), auditEvents: Object.freeze([proposedEvent, acceptedEvent, supersededEvent]) });
    },
    deleteMemory: (recordId, timestamp, reason): MemoryLifecycleResult => {
      if (reason.trim().length === 0) return result({ ok: false, errors: Object.freeze([createMemoryLifecycleError('MEMORY_DELETION_REASON_REQUIRED', 'Deletion reason is required.')]) });
      return transition(recordId, timestamp, 'memory.deleted', 'Memory deleted.', { status: 'deleted', deletedAt: timestamp, deletionReason: reason });
    },
    readMemory: (recordId): MemoryLifecycleResult => {
      const record = read(recordId);
      if (record === undefined) return result({ ok: false, errors: Object.freeze([createMemoryLifecycleError('MEMORY_RECORD_NOT_FOUND', 'Memory record was not found.')]) });
      return result({ value: record, values: Object.freeze([record]) });
    },
    queryMemory: (query = Object.freeze({})): MemoryLifecycleResult => {
      const validation = validateMemoryQuery(query);
      if (!validation.valid) return memoryValidationFailure(validation.errors);
      const statuses = query.statuses ?? activeStatuses;
      const filtered = repository.list().values
        .filter((record) => statuses.includes(record.status))
        .filter((record) => query.types === undefined || query.types.includes(record.type))
        .filter((record) => query.tags === undefined || query.tags.length === 0 || query.tags.some((tag) => record.tags.includes(normalize(tag))))
        .filter((record) => shouldIncludeBySensitivity(record, query.maxSensitivity))
        .filter((record) => notExpiredByQuery(record, query.now))
        .filter((record) => matchesKeywords(record, query.keywords))
        .sort(sortForRetrieval(query));
      return result({ values: Object.freeze(filtered.slice(0, query.limit ?? filtered.length)) });
    },
    selectMemoryContext: (input): MemoryLifecycleResult<MemoryContextSelection> => {
      if (!Number.isInteger(input.maxRecords) || input.maxRecords <= 0 || !Number.isInteger(input.maxTotalContentLength) || input.maxTotalContentLength <= 0) return result({ ok: false, errors: Object.freeze([createMemoryLifecycleError('MEMORY_CONTEXT_BUDGET_INVALID', 'Memory context budgets must be positive integers.')]) });
      if (!Array.isArray(input.allowedSensitivities) || input.allowedSensitivities.some((sensitivity) => !isMemorySensitivity(sensitivity))) return result({ ok: false, errors: Object.freeze([createMemoryLifecycleError('MEMORY_SENSITIVITY_INVALID', 'Memory context allowed sensitivities are invalid.')]) });
      const queried = service.queryMemory({ ...input.query, now: input.query.now ?? input.timestamp, statuses: input.query.statuses ?? activeStatuses });
      if (!queried.ok) return result({ ok: false, warnings: queried.warnings, errors: queried.errors, auditEvents: queried.auditEvents });
      const records = queried.values
        .filter((record) => input.allowedSensitivities.includes(record.sensitivity))
        .slice(0, input.maxRecords);
      const items: MemoryContextItem[] = [];
      let remaining = input.maxTotalContentLength;
      let budgetExhausted = false;
      for (const record of records) {
        if (remaining <= 0) {
          budgetExhausted = true;
          break;
        }
        const content = record.content.length > remaining ? record.content.slice(0, remaining) : record.content;
        const truncated = content.length < record.content.length;
        remaining -= content.length;
        if (truncated) budgetExhausted = true;
        items.push(Object.freeze({
          recordId: record.recordId,
          type: record.type,
          content,
          tags: Object.freeze([...record.tags]),
          sensitivity: record.sensitivity,
          confidence: record.confidence,
          sourceKind: record.source.kind,
          truncated,
          metadata: createMemoryMetadata({ verification: record.verification }),
        }));
      }
      const selection: MemoryContextSelection = Object.freeze({
        items: Object.freeze(items),
        totalContentLength: input.maxTotalContentLength - remaining,
        budgetExhausted,
        metadata: createMemoryMetadata({ selectedRecords: items.length }),
      });
      const timestamp = input.timestamp ?? input.query.now ?? records[0]?.updatedAt ?? '1970-01-01T00:00:00.000Z';
      const event = contextEventFor(auditEvents, timestamp, items.length, budgetExhausted);
      appendEvent(event);
      return result({ value: selection, values: Object.freeze([selection]), auditEvents: Object.freeze([event]) });
    },
    listAuditEvents: (recordId): readonly MemoryAuditEvent[] => Object.freeze(auditEvents.filter((event) => recordId === undefined || event.recordId === recordId).map((event) => structuredClone(event) as MemoryAuditEvent)),
    clear: (): MemoryLifecycleResult => {
      const cleared = repository.clear();
      auditEvents = Object.freeze([]);
      return result({ ok: cleared.ok, errors: cleared.errors });
    },
  });
  return service;
};

export const createMemoryLifecycleBackedMemory = (service: MemoryLifecycleService = createMemoryLifecycleService()): Memory => {
  const legacyIdToRecordId = new Map<string, string>();
  let replacementSequence = 0;
  const legacyEntryToRecord = (entry: MemoryEntry, recordId: string): ProposeMemoryInput => ({
    recordId,
    type: legacyCategoryToType(entry.category),
    source: Object.freeze({ sourceId: `legacy.${entry.id}`, kind: 'system', ref: entry.id, metadata: createMemoryMetadata({ legacy: true }) }),
    content: entry.content,
    tags: entry.tags,
    sensitivity: 'internal',
    confidence: 0.8,
    timestamp: entry.createdAt,
    metadata: createMemoryMetadata({ legacyCategory: entry.category, legacyId: entry.id }),
  });
  const recordToLegacyEntry = (record: MemoryRecord): MemoryEntry => ({
    id: typeof record.metadata.legacyId === 'string' ? record.metadata.legacyId : record.recordId,
    category: typeToLegacyCategory(record.type, typeof record.metadata.legacyCategory === 'string' ? record.metadata.legacyCategory : undefined),
    content: record.content,
    tags: [...record.tags],
    createdAt: record.createdAt,
  });
  const store = (entry: MemoryEntry): void => {
    const currentRecordId = legacyIdToRecordId.get(entry.id);
    if (currentRecordId !== undefined && service.readMemory(currentRecordId).value?.status === 'active') {
      replacementSequence += 1;
      const replacementRecordId = `${entry.id}.replacement.${replacementSequence.toString().padStart(6, '0')}`;
      const superseded = service.supersedeMemory(currentRecordId, legacyEntryToRecord(entry, replacementRecordId));
      if (!superseded.ok) throw new Error(superseded.errors.map((error) => error.code).join(','));
      legacyIdToRecordId.set(entry.id, replacementRecordId);
      return;
    }
    const proposed = service.proposeMemory(legacyEntryToRecord(entry, entry.id));
    if (!proposed.ok) throw new Error(proposed.errors.map((error) => error.code).join(','));
    const accepted = service.acceptMemory(entry.id, entry.createdAt, 'system_verified');
    if (!accepted.ok) throw new Error(accepted.errors.map((error) => error.code).join(','));
    legacyIdToRecordId.set(entry.id, entry.id);
  };
  const retrieve = (query: LegacyMemoryQuery): MemoryEntry[] => {
    const keywords = query.keywords?.map(normalize).filter((keyword) => keyword.length > 0);
    if (query.keywords !== undefined && keywords?.length === 0) return [];
    return service.queryMemory({
      ...(query.category === undefined ? {} : { types: Object.freeze([legacyCategoryToType(query.category)]) }),
      tags: Object.freeze([...(query.tags ?? [])]),
      ...(keywords === undefined ? {} : { keywords: Object.freeze(keywords) }),
      ...(query.limit === undefined ? {} : { limit: query.limit }),
    }).values.map(recordToLegacyEntry);
  };
  return Object.freeze({
    store,
    retrieve,
    getById: (id: string): MemoryEntry | undefined => {
      const record = service.readMemory(legacyIdToRecordId.get(id) ?? id).value;
      return record === undefined || record.status === 'deleted' ? undefined : recordToLegacyEntry(record);
    },
    getAll: (): MemoryEntry[] => service.queryMemory({ statuses: Object.freeze(['active']) }).values.map(recordToLegacyEntry),
    hasContent: (content: string): boolean => service.queryMemory({ keywords: Object.freeze([content]) }).values.some((record) => normalize(record.content) === normalize(content)),
    clear: (): void => {
      service.clear();
      legacyIdToRecordId.clear();
      replacementSequence = 0;
    },
  });
};
