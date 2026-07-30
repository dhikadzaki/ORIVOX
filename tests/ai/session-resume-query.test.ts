import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createSessionQueryApi, deterministicSessionBindingId } from '../../src/ai/sessions/index.js';
import { createStartedSession } from './session-test-helpers.js';

describe('session resume and query API', () => {
  it('plans safe coordination resume without rerunning execution or streams', () => {
    const { service, sessionId } = createStartedSession({ sessionId: 'session.resume.000001', type: 'streaming_delivery' });
    service.bindExecution(sessionId, { executionId: 'exec-1', safeSummary: 'Execution reference available.' });
    service.bindStream(sessionId, { streamId: 'stream-1', executionId: 'exec-1', lastSequence: 2, safeSummary: 'Stream reference available.' });
    service.idleSession(sessionId);
    service.suspendSession(sessionId);

    const resume = service.resumeSession(Object.freeze({
      sessionId,
      lastKnownStatus: 'suspended',
      lastExecutionId: 'exec-1',
      lastStreamId: 'stream-1',
      lastStreamSequence: 2,
      metadata: Object.freeze({ source: 'resume-test' }),
    }));

    assert.equal(resume.ok, true);
    assert.equal(resume.resumePlan?.targetStatus, 'idle');
    assert.deepEqual(resume.resumePlan?.requiredBindings, [
      deterministicSessionBindingId(sessionId, 'execution', 'exec-1'),
      deterministicSessionBindingId(sessionId, 'stream', 'stream-1'),
    ]);
    assert.equal(resume.snapshot?.status, 'suspended');
  });

  it('rejects invalid resume cursors before planning', () => {
    const { service, sessionId } = createStartedSession({ sessionId: 'session.resume.000002' });
    const invalid = service.resumeSession(Object.freeze({
      sessionId,
      lastStreamSequence: -1,
      metadata: Object.freeze({}),
    }));

    assert.equal(invalid.ok, false);
    assert.equal(invalid.resumePlan, undefined);
    assert.ok(invalid.errors.some((error) => error.code === 'SESSION_RESUME_SEQUENCE_INVALID'));
  });

  it('exposes read-only query data and terminal resumability', () => {
    const { service, sessionId } = createStartedSession({ sessionId: 'session.resume.000003' });
    service.bindExecution(sessionId, { executionId: 'exec-1', status: 'completed', safeSummary: 'Execution completed.' });
    service.idleSession(sessionId);
    service.completeSession(sessionId);
    service.closeSession(sessionId);

    const query = service.querySession(sessionId);
    assert.ok(query.snapshot);
    const queryApi = createSessionQueryApi(query.snapshot);
    assert.equal(queryApi.canResume(), false);
    assert.equal(queryApi.getSessionStatus(), 'closed');
    assert.ok(Object.isFrozen(queryApi.getSessionBindings()));
    assert.ok(Object.isFrozen(queryApi.getSessionContext().tags));
  });
});
