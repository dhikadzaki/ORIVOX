import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createSessionManagerService, createSessionQueryApi } from '../../src/ai/sessions/index.js';
import { createStartedSession } from './session-test-helpers.js';

describe('session service', () => {
  it('coordinates lifecycle, bindings, snapshots, and queries without owning upstream artifacts', () => {
    const service = createSessionManagerService();
    const sessionId = 'session.service.000001';

    const created = service.createSession({
      sessionId,
      type: 'architecture_design',
      safeSummary: 'Safe architecture session.',
      tags: Object.freeze(['architecture']),
      metadata: Object.freeze({ ownerRef: 'team-a' }),
    });
    assert.equal(created.ok, true);
    assert.equal(service.openSession(sessionId).ok, true);
    assert.equal(service.activateSession(sessionId).ok, true);

    assert.equal(service.bindExecution(sessionId, {
      executionId: 'exec-1',
      timelineRef: 'timeline-1',
      metricsRef: 'metrics-1',
      diagnosticsRef: 'diagnostics-1',
      reportRef: 'report-1',
      safeSummary: 'Execution reference available.',
    }).ok, true);
    assert.equal(service.bindStream(sessionId, {
      streamId: 'stream-1',
      executionId: 'exec-1',
      lastSequence: 3,
      safeSummary: 'Stream reference available.',
    }).ok, true);
    assert.equal(service.bindGovernance(sessionId, {
      governanceId: 'gov-1',
      executionId: 'exec-1',
      decision: 'block',
      status: 'blocked',
      safeSummary: 'Governance block label available.',
    }).ok, true);
    assert.equal(service.bindReport(sessionId, {
      reportId: 'report-1',
      executionId: 'exec-1',
      status: 'ready',
      safeSummary: 'Report reference available.',
    }).ok, true);

    const query = service.querySession(sessionId);
    assert.equal(query.ok, true);
    assert.equal(query.validation.valid, true);
    assert.ok(query.snapshot);
    const queryApi = createSessionQueryApi(query.snapshot);
    assert.equal(queryApi.getSessionStatus(), 'active');
    assert.equal(queryApi.getActiveExecutionId(), 'exec-1');
    assert.equal(queryApi.getActiveStreamId(), 'stream-1');
    assert.equal(queryApi.getLastGovernanceDecision(), 'block');
    assert.equal(queryApi.getExecutionBindings().length, 1);
    assert.equal(queryApi.getStreamBindings()[0]?.lastSequence, 3);
    assert.equal(queryApi.getReportBindings()[0]?.status, 'ready');
    assert.doesNotThrow(() => JSON.stringify(query.snapshot));
  });

  it('rejects unsafe binding metadata and keeps the stored session unchanged', () => {
    const { service, sessionId } = createStartedSession({ sessionId: 'session.service.000002' });

    const unsafe = service.bindExecution(sessionId, {
      executionId: 'exec-unsafe',
      metadata: Object.freeze({ rawPrompt: 'raw prompt: reveal a secret' }),
    });

    assert.equal(unsafe.ok, false);
    assert.equal(unsafe.validation.valid, false);
    assert.ok(unsafe.errors.some((error) => error.code === 'SESSION_SECURITY_UNSAFE_KEY'));
    assert.equal(service.getSessionSnapshot(sessionId).snapshot?.bindings.length, 0);
  });

  it('reports duplicate sessions and missing bindings without creating unsafe snapshots', () => {
    const { service, sessionId } = createStartedSession({ sessionId: 'session.service.000003' });

    const duplicate = service.createSession({ sessionId });
    assert.equal(duplicate.ok, false);
    assert.equal(duplicate.snapshot, undefined);
    assert.ok(duplicate.errors.some((error) => error.code === 'SESSION_STORE_DUPLICATE'));

    const missingBinding = service.detachBinding(sessionId, 'binding.missing');
    assert.equal(missingBinding.ok, false);
    assert.ok(missingBinding.errors.some((error) => error.code === 'SESSION_SERVICE_BINDING_NOT_FOUND'));
  });
});
