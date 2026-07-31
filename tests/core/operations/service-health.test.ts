import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createHealthService } from '../../../src/core/operations/index.js';

const T0 = '2026-01-01T00:00:00.000Z';

describe('Service Health, SLI, SLO & Error Budget (4.6G)', () => {
  it('defines SLIs and SLOs, assesses health', () => {
    const svc = createHealthService();

    svc.defineSLI({
      sliId: 'sli.availability.1', serviceId: 'svc.api', dimension: 'availability',
      name: 'API Availability', measurementWindow: 'monthly',
      numerator: 'success_count', denominator: 'total_count',
      metadata: {},
    });

    svc.defineSLO({
      sloId: 'slo.availability.1', sliId: 'sli.availability.1',
      targetValue: 0.999, window: '28d', status: 'compliant', metadata: {},
    });

    const health = svc.assessHealth('svc.api', T0);
    assert.equal(health.ok, true);
    assert.equal(health.value?.state, 'healthy');

    const budget = svc.getErrorBudget('slo.availability.1');
    assert.equal(budget.ok, true);
    assert.ok(budget.value !== undefined);
    assert.equal(budget.value.remainingBudget > 0, true);
  });

  it('detects SLO violations', () => {
    const svc = createHealthService();
    svc.defineSLI({ sliId: 'sli.latency.1', serviceId: 'svc.db', dimension: 'latency', name: 'DB Latency', measurementWindow: 'monthly', numerator: 'fast', denominator: 'all', metadata: {} });
    svc.defineSLO({ sloId: 'slo.latency.1', sliId: 'sli.latency.1', targetValue: 0.99, window: '28d', status: 'breached', metadata: {} });

    const health = svc.assessHealth('svc.db', T0);
    assert.equal(health.value?.state, 'unhealthy');
    assert.equal(health.value?.sloViolations.length, 1);
  });
});
