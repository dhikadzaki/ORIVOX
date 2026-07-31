import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createInMemorySessionStateStore, createSessionManagerService } from '../../src/ai/sessions/index.js';
import { sampleSessionState } from './session-test-helpers.js';

const runDeterministicScenario = () => {
  const service = createSessionManagerService();
  const sessionId = 'session.deterministic.000001';
  service.createSession({ sessionId, type: 'evaluation', safeSummary: 'Safe deterministic session.' });
  service.openSession(sessionId);
  service.activateSession(sessionId);
  service.bindStream(sessionId, { streamId: 'stream-1', executionId: 'exec-1', lastSequence: 1, safeSummary: 'Stream reference available.' });
  service.bindExecution(sessionId, { executionId: 'exec-1', safeSummary: 'Execution reference available.' });
  return service.querySession(sessionId).snapshot;
};

describe('session determinism and immutability', () => {
  it('produces stable snapshots for identical service operations', () => {
    assert.deepEqual(runDeterministicScenario(), runDeterministicScenario());
  });

  it('does not mutate source state when transitioning through a store-backed service', () => {
    const sourceState = sampleSessionState({ sessionId: 'session.immutable.000001' });
    const service = createSessionManagerService(createInMemorySessionStateStore([sourceState]));

    const opened = service.openSession(sourceState.sessionId);
    assert.equal(sourceState.status, 'created');
    assert.notEqual(opened.state, sourceState);
    assert.equal(opened.state?.status, 'open');
    assert.ok(Object.isFrozen(opened.snapshot));
    assert.ok(Object.isFrozen(opened.snapshot?.context));
    assert.ok(Object.isFrozen(opened.snapshot?.bindings));
  });

  it('does not mutate resume cursors while planning', () => {
    const service = createSessionManagerService();
    const sessionId = 'session.immutable.000002';
    const cursor = Object.freeze({ sessionId, lastKnownStatus: 'open' as const, metadata: Object.freeze({ source: 'cursor-test' }) });

    service.createSession({ sessionId, safeSummary: 'Safe cursor session.' });
    service.openSession(sessionId);
    service.resumeSession(cursor);

    assert.deepEqual(cursor, Object.freeze({ sessionId, lastKnownStatus: 'open', metadata: Object.freeze({ source: 'cursor-test' }) }));
  });
});
