import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  SESSION_STATUSES,
  SESSION_TYPES,
  createSessionMetadata,
  deterministicSessionBindingId,
  deterministicSessionId,
  isSessionMetadata,
} from '../../src/ai/sessions/index.js';

describe('session models', () => {
  it('defines stable workflow types and lifecycle statuses', () => {
    assert.ok(SESSION_TYPES.includes('architecture_design'));
    assert.ok(SESSION_TYPES.includes('streaming_delivery'));
    assert.ok(SESSION_STATUSES.includes('suspended'));
    assert.ok(SESSION_STATUSES.includes('expired'));
  });

  it('creates deterministic safe identifiers', () => {
    assert.equal(deterministicSessionId('Architecture Review', 1), 'session.architecture.review.000001');
    assert.equal(deterministicSessionBindingId('Session A', 'execution', 'Exec 42'), 'binding.session.a.execution.exec.42');
    assert.throws(() => deterministicSessionId('bad', -1), /stableIndex/u);
  });

  it('accepts shallow primitive metadata only', () => {
    assert.ok(isSessionMetadata(createSessionMetadata(Object.freeze({ ok: true, count: 1, label: 'safe' }))));
    assert.equal(isSessionMetadata(Object.freeze({ nested: Object.freeze({ no: true }) })), false);
    assert.equal(isSessionMetadata(Object.freeze({ list: Object.freeze(['no']) })), false);
    assert.equal(isSessionMetadata(Object.freeze({ count: Number.NaN })), false);
  });
});
