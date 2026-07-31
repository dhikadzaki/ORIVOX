import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  checksumPayload,
  createInMemoryDurableExecutionRepository,
  createInMemoryIdempotencyRepository,
  recoverDurableExecutionFromCheckpoint,
} from '../../src/ai/durable-execution/index.js';
import { sampleDurableExecutionState } from './durable-execution-test-helpers.js';

describe('durable execution repositories', () => {
  it('enforces optimistic concurrency on execution state updates', () => {
    const state = sampleDurableExecutionState();
    const repository = createInMemoryDurableExecutionRepository([state]);
    const next = Object.freeze({ ...state, version: 2, status: 'paused' as const });

    assert.equal(repository.update(next, 2).ok, false);
    const updated = repository.update(next, 1);
    assert.equal(updated.ok, true);
    assert.equal(updated.value?.version, 2);
  });

  it('stores idempotency records without replacing existing keys', () => {
    const repository = createInMemoryIdempotencyRepository();
    const record = Object.freeze({ idempotencyKey: 'key-1', executionId: 'exec-1', resultStatus: 'running' as const, resultVersion: 1, metadata: Object.freeze({}) });

    assert.equal(repository.create(record).ok, true);
    assert.equal(repository.create(record).ok, false);
    assert.equal(repository.read('key-1').value?.executionId, 'exec-1');
  });

  it('detects corrupted checkpoints before recovery', () => {
    const state = sampleDurableExecutionState();
    const checkpoint = Object.freeze({
      checkpointId: 'checkpoint-1',
      executionId: state.executionId,
      sequence: 1,
      status: state.status,
      checksum: checksumPayload(Object.freeze({ valid: true })),
      payload: Object.freeze({ valid: false }),
      timestamp: state.updatedAt,
      metadata: Object.freeze({}),
    });

    const recovery = recoverDurableExecutionFromCheckpoint(state, checkpoint);
    assert.equal(recovery.ok, false);
    assert.ok(recovery.errors.some((error) => error.code === 'WORKFLOW_CHECKPOINT_CORRUPTED'));
  });
});
