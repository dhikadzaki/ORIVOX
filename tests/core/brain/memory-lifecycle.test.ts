import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  MEMORY_LIFECYCLE_SCHEMA_VERSION,
  createInMemoryMemoryRecordRepository,
  createMemoryLifecycleError,
  createMemoryLifecycleBackedMemory,
  createMemoryLifecycleService,
  createMemoryMetadata,
  validateMemorySerialization,
  type MemoryRecord,
  type MemoryRecordRepository,
  type MemorySource,
  type ProposeMemoryInput,
} from '../../../src/core/brain/index.js';

const T0 = '2026-01-01T00:00:00.000Z';
const T1 = '2026-01-01T00:01:00.000Z';
const T2 = '2026-01-01T00:02:00.000Z';
const T3 = '2026-01-01T00:03:00.000Z';

const userSource = (sourceId = 'source.user'): MemorySource => ({
  sourceId,
  kind: 'user',
  ref: sourceId,
  metadata: createMemoryMetadata({ test: true }),
});

const memoryInput = (overrides: Partial<ProposeMemoryInput> = {}): ProposeMemoryInput => ({
  recordId: 'memory.default',
  type: 'project',
  source: userSource(),
  content: 'ORIVOX should remember clinical scheduling constraints.',
  tags: ['Healthcare', 'Scheduling'],
  sensitivity: 'internal',
  confidence: 0.9,
  timestamp: T0,
  ...overrides,
});

const memoryRecord = (overrides: Partial<MemoryRecord> = {}): MemoryRecord => ({
  schemaVersion: MEMORY_LIFECYCLE_SCHEMA_VERSION,
  recordId: 'repo.memory',
  type: 'semantic',
  status: 'proposed',
  source: userSource('source.repository'),
  content: 'Repository memory content',
  tags: ['repository'],
  sensitivity: 'internal',
  confidence: 0.85,
  verification: 'unverified',
  createdAt: T0,
  updatedAt: T0,
  version: 1,
  metadata: createMemoryMetadata(),
  ...overrides,
});

describe('Memory Lifecycle Engine', () => {
  it('moves memory through proposal, acceptance, verification, and expiry with audit events', () => {
    const service = createMemoryLifecycleService();

    const proposed = service.proposeMemory(memoryInput({ recordId: 'memory.lifecycle' }));
    assert.equal(proposed.ok, true);
    assert.equal(proposed.value?.status, 'proposed');
    assert.deepEqual(proposed.value?.tags, ['healthcare', 'scheduling']);

    const accepted = service.acceptMemory('memory.lifecycle', T1, 'user_confirmed');
    assert.equal(accepted.ok, true);
    assert.equal(accepted.value?.status, 'active');
    assert.equal(accepted.value?.verification, 'user_confirmed');
    assert.equal(accepted.value?.version, 2);

    const verified = service.verifyMemory('memory.lifecycle', T2, 'system_verified');
    assert.equal(verified.ok, true);
    assert.equal(verified.value?.verification, 'system_verified');

    const expired = service.expireMemory('memory.lifecycle', T3);
    assert.equal(expired.ok, true);
    assert.equal(expired.value?.status, 'expired');

    const terminalUpdate = service.verifyMemory('memory.lifecycle', T3, 'disputed');
    assert.equal(terminalUpdate.ok, false);
    assert.equal(terminalUpdate.errors[0]?.code, 'MEMORY_INVALID_STATE');
    assert.deepEqual(
      service.listAuditEvents('memory.lifecycle').map((event) => event.eventType),
      ['memory.proposed', 'memory.accepted', 'memory.verified', 'memory.expired'],
    );
  });

  it('enforces validation, security scanning, and persistence policy before activation', () => {
    const unsafe = validateMemorySerialization({ rawPrompt: 'never persist prompt text' });
    assert.equal(unsafe.valid, false);
    assert.equal(unsafe.errors[0]?.code, 'MEMORY_SECURITY_UNSAFE_KEY');

    const service = createMemoryLifecycleService();
    const deniedSource = service.proposeMemory(memoryInput({
      recordId: 'memory.denied-source',
      source: { ...userSource('source.knowledge'), kind: 'knowledge_reference' },
    }));
    assert.equal(deniedSource.ok, false);
    assert.equal(deniedSource.errors[0]?.code, 'MEMORY_SOURCE_KIND_DENIED');

    assert.equal(service.proposeMemory(memoryInput({ recordId: 'memory.secret', sensitivity: 'secret' })).ok, true);
    const deniedSensitivity = service.acceptMemory('memory.secret', T1);
    assert.equal(deniedSensitivity.ok, false);
    assert.equal(deniedSensitivity.errors[0]?.code, 'MEMORY_SENSITIVITY_DENIED');

    assert.equal(service.proposeMemory(memoryInput({ recordId: 'memory.low-confidence', confidence: 0.59 })).ok, true);
    const deniedConfidence = service.acceptMemory('memory.low-confidence', T1);
    assert.equal(deniedConfidence.ok, false);
    assert.equal(deniedConfidence.errors[0]?.code, 'MEMORY_CONFIDENCE_TOO_LOW');

    const invalidTimestamp = service.proposeMemory(memoryInput({ recordId: 'memory.invalid-time', timestamp: 'not-a-date' }));
    assert.equal(invalidTimestamp.ok, false);
    assert.equal(invalidTimestamp.errors[0]?.code, 'MEMORY_TIMESTAMP_INVALID');

    const invalidExpiry = service.proposeMemory(memoryInput({
      recordId: 'memory.invalid-expiry',
      expiresAt: T0,
    }));
    assert.equal(invalidExpiry.ok, false);
    assert.equal(invalidExpiry.errors[0]?.code, 'MEMORY_EXPIRATION_INVALID');
  });

  it('keeps repository records isolated and rejects stale concurrent writes', () => {
    const repository = createInMemoryMemoryRecordRepository();
    const record = memoryRecord();

    const created = repository.create(record);
    assert.equal(created.ok, true);

    const duplicate = repository.create(record);
    assert.equal(duplicate.ok, false);
    assert.equal(duplicate.errors[0]?.code, 'MEMORY_DUPLICATE_RECORD');
    const duplicateRead = duplicate.values[0];
    assert(duplicateRead);
    (duplicateRead as { content: string }).content = 'mutated duplicate failure result';
    assert.equal(repository.read('repo.memory').value?.content, 'Repository memory content');

    const externalRead = repository.read('repo.memory').value;
    assert(externalRead);
    (externalRead as { content: string }).content = 'mutated outside repository';
    assert.equal(repository.read('repo.memory').value?.content, 'Repository memory content');

    const stale = repository.update(memoryRecord({ content: 'stale update', updatedAt: T1, version: 2 }), 0);
    assert.equal(stale.ok, false);
    assert.equal(stale.errors[0]?.code, 'MEMORY_CONCURRENCY_CONFLICT');

    const updated = repository.update(memoryRecord({ content: 'committed update', updatedAt: T1, version: 2 }), 1);
    assert.equal(updated.ok, true);
    assert.equal(updated.value?.content, 'committed update');
    assert.equal(updated.value?.version, 2);
  });

  it('commits multiple repository writes atomically', () => {
    const repository = createInMemoryMemoryRecordRepository();
    assert.equal(repository.create(memoryRecord({ recordId: 'repo.one' })).ok, true);

    const current = repository.read('repo.one').value;
    assert(current);
    const committed = repository.commit([
      { action: 'update', record: memoryRecord({ recordId: 'repo.one', status: 'rejected', updatedAt: T1, version: 2 }), expectedVersion: current.version },
      { action: 'create', record: memoryRecord({ recordId: 'repo.two' }) },
    ]);
    assert.equal(committed.ok, true);
    assert.equal(repository.read('repo.one').value?.status, 'rejected');
    assert.equal(repository.read('repo.two').value?.status, 'proposed');

    const failed = repository.commit([
      { action: 'update', record: memoryRecord({ recordId: 'repo.one', content: 'should not commit', updatedAt: T2, version: 3 }), expectedVersion: 1 },
      { action: 'create', record: memoryRecord({ recordId: 'repo.three' }) },
    ]);
    assert.equal(failed.ok, false);
    assert.equal(failed.errors[0]?.code, 'MEMORY_CONCURRENCY_CONFLICT');
    assert.equal(repository.read('repo.one').value?.content, 'Repository memory content');
    assert.equal(repository.read('repo.three').ok, false);
  });

  it('links superseded records to active replacements and supports audited deletion', () => {
    const service = createMemoryLifecycleService();
    assert.equal(service.proposeMemory(memoryInput({ recordId: 'memory.current' })).ok, true);
    assert.equal(service.acceptMemory('memory.current', T1, 'system_verified').ok, true);

    const superseded = service.supersedeMemory('memory.current', memoryInput({
      recordId: 'memory.current.v2',
      content: 'ORIVOX should remember updated scheduling constraints.',
      timestamp: T2,
    }));

    assert.equal(superseded.ok, true);
    assert.equal(superseded.value?.status, 'superseded');
    assert.equal(superseded.value?.supersededByRecordId, 'memory.current.v2');

    const replacement = service.readMemory('memory.current.v2').value;
    assert.equal(replacement?.status, 'active');
    assert.equal(replacement?.supersedesRecordId, 'memory.current');
    assert.deepEqual(service.queryMemory().values.map((record) => record.recordId), ['memory.current.v2']);

    const deleted = service.deleteMemory('memory.current.v2', T3, 'No longer needed.');
    assert.equal(deleted.ok, true);
    assert.equal(deleted.value?.status, 'deleted');
    assert.equal(deleted.value?.deletionReason, 'No longer needed.');
    assert.deepEqual(service.queryMemory().values, []);
    assert(
      service.listAuditEvents('memory.current.v2').some((event) => event.eventType === 'memory.deleted'),
    );
  });

  it('does not create replacement memory when atomic supersession commit fails', () => {
    const repository = createInMemoryMemoryRecordRepository();
    const failingCommitRepository: MemoryRecordRepository = {
      ...repository,
      commit: () => ({
        ok: false,
        values: repository.list().values,
        errors: [createMemoryLifecycleError('TEST_COMMIT_FAILED', 'Injected commit failure.')],
        metadata: createMemoryMetadata(),
      }),
    };
    const service = createMemoryLifecycleService(failingCommitRepository);
    assert.equal(service.proposeMemory(memoryInput({ recordId: 'memory.atomic' })).ok, true);
    assert.equal(service.acceptMemory('memory.atomic', T1, 'system_verified').ok, true);

    const superseded = service.supersedeMemory('memory.atomic', memoryInput({
      recordId: 'memory.atomic.v2',
      content: 'Replacement should not be stored.',
      timestamp: T2,
    }));

    assert.equal(superseded.ok, false);
    assert.equal(superseded.errors[0]?.code, 'TEST_COMMIT_FAILED');
    assert.equal(service.readMemory('memory.atomic').value?.status, 'active');
    assert.equal(service.readMemory('memory.atomic.v2').ok, false);
    assert.deepEqual(
      service.listAuditEvents('memory.atomic').map((event) => event.eventType),
      ['memory.proposed', 'memory.accepted'],
    );
  });

  it('selects prompt context within record, sensitivity, and content-length budgets', () => {
    const service = createMemoryLifecycleService();
    for (const input of [
      memoryInput({ recordId: 'memory.public', content: 'Alpha note', sensitivity: 'public', confidence: 0.95 }),
      memoryInput({ recordId: 'memory.internal', content: 'Beta memory is long', sensitivity: 'internal', confidence: 0.9 }),
      memoryInput({ recordId: 'memory.sensitive', content: 'Sensitive note', sensitivity: 'sensitive', confidence: 0.99 }),
    ]) {
      assert.equal(service.proposeMemory(input).ok, true);
      assert.equal(service.acceptMemory(input.recordId, T1).ok, true);
    }

    const selection = service.selectMemoryContext({
      query: {},
      maxRecords: 2,
      maxTotalContentLength: 15,
      allowedSensitivities: ['public', 'internal'],
      timestamp: T2,
    });

    assert.equal(selection.ok, true);
    assert.equal(selection.auditEvents[0]?.eventType, 'memory.context.selected');
    assert.equal(service.listAuditEvents('memory.context.selection')[0]?.timestamp, T2);
    assert.equal(selection.value?.totalContentLength, 15);
    assert.equal(selection.value?.budgetExhausted, true);
    assert.deepEqual(
      selection.value?.items.map((item) => [item.recordId, item.content, item.truncated]),
      [
        ['memory.public', 'Alpha note', false],
        ['memory.internal', 'Beta ', true],
      ],
    );

    const invalidContext = service.selectMemoryContext({
      query: { now: 'not-a-date' },
      maxRecords: 1,
      maxTotalContentLength: 10,
      allowedSensitivities: ['public'],
    });
    assert.equal(invalidContext.ok, false);
    assert.equal(invalidContext.errors[0]?.code, 'MEMORY_TIMESTAMP_INVALID');
  });

  it('provides a lifecycle-backed implementation of the legacy Memory API', () => {
    const service = createMemoryLifecycleService();
    const memory = createMemoryLifecycleBackedMemory(service);
    const entry = {
      id: 'legacy-1',
      category: 'project' as const,
      content: 'Patient admission workflow',
      tags: ['hospital'],
      createdAt: T0,
    };

    memory.store(entry);
    entry.content = 'Changed by caller';
    entry.tags.push('changed');

    assert.equal(memory.getById('legacy-1')?.content, 'Patient admission workflow');
    assert.deepEqual(memory.retrieve({ keywords: ['patient'] }).map((item) => item.id), ['legacy-1']);
    assert.deepEqual(memory.retrieve({ keywords: [] }), []);
    assert.equal(memory.hasContent(' patient admission workflow '), true);

    memory.store({
      id: 'legacy-1',
      category: 'project',
      content: 'Replacement admission workflow',
      tags: ['replacement'],
      createdAt: T1,
    });

    assert.equal(memory.getById('legacy-1')?.content, 'Replacement admission workflow');
    assert.deepEqual(memory.getAll().map((item) => item.id), ['legacy-1']);
    assert.equal(memory.hasContent('Patient admission workflow'), false);
    assert.equal(memory.hasContent('Replacement admission workflow'), true);
    assert.equal(service.readMemory('legacy-1').value?.status, 'superseded');
    assert.equal(service.readMemory('legacy-1.replacement.000001').value?.status, 'active');
  });
});
