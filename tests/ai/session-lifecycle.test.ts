import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  canTransitionSessionStatus,
  createSessionLifecycleTransition,
  createSessionManagerService,
  validateSessionLifecycleTransition,
} from '../../src/ai/sessions/index.js';

describe('session lifecycle', () => {
  it('allows explicit forward coordination transitions and rejects forbidden ones', () => {
    assert.equal(canTransitionSessionStatus('created', 'open'), true);
    assert.equal(canTransitionSessionStatus('idle', 'suspended'), true);
    assert.equal(canTransitionSessionStatus('suspended', 'active'), false);
    assert.equal(canTransitionSessionStatus('closed', 'active'), false);

    const forbidden = validateSessionLifecycleTransition(createSessionLifecycleTransition({
      sessionId: 'session.lifecycle.000001',
      from: 'closed',
      to: 'active',
      safeSummary: 'Forbidden transition.',
      metadata: Object.freeze({}),
    }));
    assert.equal(forbidden.valid, false);
    assert.ok(forbidden.errors.some((error) => error.code === 'SESSION_LIFECYCLE_TRANSITION_FORBIDDEN'));
  });

  it('enforces lifecycle transitions through the service', () => {
    const service = createSessionManagerService();
    const sessionId = 'session.lifecycle.000002';

    assert.equal(service.createSession({ sessionId, type: 'architecture_design', safeSummary: 'Safe lifecycle session.' }).ok, true);
    assert.equal(service.completeSession(sessionId).ok, false);
    assert.equal(service.openSession(sessionId).state?.status, 'open');
    assert.equal(service.activateSession(sessionId).state?.status, 'active');
    assert.equal(service.idleSession(sessionId).state?.status, 'idle');
    assert.equal(service.suspendSession(sessionId).state?.status, 'suspended');
    assert.equal(service.activateSession(sessionId).ok, false);
    assert.equal(service.idleSession(sessionId).state?.status, 'idle');
    assert.equal(service.completeSession(sessionId).state?.status, 'completed');
    assert.equal(service.closeSession(sessionId).state?.status, 'closed');
    assert.equal(service.activateSession(sessionId).ok, false);
  });
});
