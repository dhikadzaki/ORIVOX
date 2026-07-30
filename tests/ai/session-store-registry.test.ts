import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createInMemorySessionStateStore, createSessionRegistry, type SessionRegistryPolicy } from '../../src/ai/sessions/index.js';
import { sampleSessionState } from './session-test-helpers.js';

describe('session store and registry', () => {
  it('rejects duplicate session IDs in the in-memory store', () => {
    const state = sampleSessionState();
    const store = createInMemorySessionStateStore();

    assert.equal(store.create(state).ok, true);
    const duplicate = store.create(state);
    assert.equal(duplicate.ok, false);
    assert.ok(duplicate.errors.some((error) => error.code === 'SESSION_STORE_DUPLICATE'));
  });

  it('creates deterministic registry entries before applying max entry policy', () => {
    const policy: SessionRegistryPolicy = Object.freeze({
      maxEntries: 2,
      rejectDuplicateSessionIds: true,
      preserveStableOrder: true,
    });
    const registry = createSessionRegistry([
      sampleSessionState({ sessionId: 'session.c.000003' }),
      sampleSessionState({ sessionId: 'session.a.000001' }),
      sampleSessionState({ sessionId: 'session.b.000002' }),
    ], Object.freeze({ source: 'registry-test' }), policy);

    assert.deepEqual(registry.entries.map((entry) => entry.sessionId), ['session.a.000001', 'session.b.000002']);
    assert.equal(registry.metadata.source, 'registry-test');
  });

  it('returns sorted snapshots from the in-memory store', () => {
    const store = createInMemorySessionStateStore([
      sampleSessionState({ sessionId: 'session.z.000026' }),
      sampleSessionState({ sessionId: 'session.a.000001' }),
    ]);

    assert.deepEqual(store.snapshot().entries.map((entry) => entry.sessionId), ['session.a.000001', 'session.z.000026']);
  });
});
