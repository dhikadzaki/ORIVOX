import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createUsageService } from '../../../src/core/operations/index.js';

const T0 = '2026-01-01T00:00:00.000Z';
const T1 = '2026-01-02T00:00:00.000Z';

describe('Usage & Behavior Intelligence (4.6E)', () => {
  it('records and retrieves usage events', () => {
    const svc = createUsageService();
    const e = svc.recordEvent({
      eventId: 'evt.1', featureId: 'f1', actorRef: 'anon.1',
      tenantScope: 'default', action: 'view', durationMs: 100, success: true,
      timestamp: T0, metadata: {},
    });
    assert.equal(e.ok, true);
    assert.equal(svc.getEvents('f1').values.length, 1);
  });

  it('calculates adoption and retention', () => {
    const svc = createUsageService();
    svc.recordEvent({ eventId: 'e1', featureId: 'f1', actorRef: 'user.1', tenantScope: 't', action: 'use', durationMs: 50, success: true, timestamp: T0, metadata: {} });
    svc.recordEvent({ eventId: 'e2', featureId: 'f1', actorRef: 'user.2', tenantScope: 't', action: 'use', durationMs: 50, success: true, timestamp: T0, metadata: {} });
    svc.recordEvent({ eventId: 'e3', featureId: 'f1', actorRef: 'user.1', tenantScope: 't', action: 'use', durationMs: 50, success: true, timestamp: T1, metadata: {} });

    const adoption = svc.getAdoptionRate('f1');
    assert.equal(adoption.ok, true);
    assert.equal(adoption.value?.totalEvents, 3);
    assert.equal(adoption.value?.uniqueActors, 2);

    const retention = svc.getRetentionRate('f1', T0);
    assert.equal(retention.ok, true);
    assert.ok(retention.value !== undefined);
    assert.ok(retention.value.retentionRate > 0);
  });
});
