import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  createOutcomeService,
  createOutcomeId,
  createMetricId,
} from '../../../src/core/operations/index.js';

const T0 = '2026-01-01T00:00:00.000Z';
const T1 = '2026-01-01T00:01:00.000Z';
describe('Product Outcome & Success Metric Engine (4.6B)', () => {
  it('creates outcomes and manages status transitions', () => {
    const svc = createOutcomeService();

    const created = svc.createOutcome('product.test', 'Improve deployment frequency', 'Reduce time from commit to production', 'technical', T0);
    assert.equal(created.ok, true);
    assert.equal(created.value?.outcomeId, createOutcomeId('product.test', 'Improve deployment frequency'));

    const dup = svc.createOutcome('product.test', 'Improve deployment frequency', 'Duplicate', 'technical', T0);
    assert.equal(dup.ok, false);

    const invalid = svc.createOutcome('product.test', '', 'Empty', 'technical', T0);
    assert.equal(invalid.ok, false);

    const outcomeId = created.value!.outcomeId;
    const activated = svc.updateOutcomeStatus(outcomeId, 'active', T1);
    assert.equal(activated.ok, true);
    assert.equal(activated.value?.status, 'active');

    const read = svc.getOutcome(outcomeId);
    assert.equal(read.ok, true);
    assert.equal(read.value?.name, 'Improve deployment frequency');
  });

  it('manages metrics with value updates and evaluation', () => {
    const svc = createOutcomeService();
    const created = svc.createOutcome('product.test', 'Reduce error rate', 'Reduce API error rate below threshold', 'technical', T0);
    assert(created.value);
    const outcomeId = created.value.outcomeId;

    const withMetric = svc.addMetric(outcomeId, 'Error Rate P99', 'P99 error rate', 'decrease', 0.01, 'percent', 'daily', T0);
    assert.equal(withMetric.ok, true);
    assert.equal(withMetric.value?.metrics.length, 1);

    const metricId = createMetricId(outcomeId, 'Error Rate P99');
    const updated = svc.updateMetricValue(outcomeId, metricId, 0.005, T1);
    assert.equal(updated.ok, true);
    assert.equal(updated.value?.metrics[0]?.currentValue, 0.005);

    const unknownMetric = svc.updateMetricValue(outcomeId, 'metric.nonexistent', 0.1, T1);
    assert.equal(unknownMetric.ok, false);

    const evaluated = svc.evaluateOutcome(outcomeId);
    assert.equal(evaluated.ok, true);
    assert.equal(evaluated.value?.status, 'achieved');
  });

  it('links outcomes to requirements, features, services, goals', () => {
    const svc = createOutcomeService();
    const created = svc.createOutcome('product.test', 'Improve reliability', 'Increase uptime', 'technical', T0);
    assert(created.value);
    const outcomeId = created.value.outcomeId;

    const withReq = svc.linkRequirement(outcomeId, 'req.001');
    assert.equal(withReq.ok, true);
    assert.deepEqual(withReq.value?.requirementIds, ['req.001']);

    svc.linkFeature(outcomeId, 'feature.circuit-breaker');
    svc.linkService(outcomeId, 'service.api-gateway');
    svc.linkGoal(outcomeId, 'goal.reliability');

    const read = svc.getOutcome(outcomeId);
    assert.equal(read.value?.featureIds.length, 1);
    assert.equal(read.value?.serviceIds.length, 1);
    assert.equal(read.value?.goalIds.length, 1);
  });

  it('lists outcomes with filtering', () => {
    const svc = createOutcomeService();
    svc.createOutcome('product.a', 'Outcome A1', 'Desc', 'business', T0);
    svc.createOutcome('product.a', 'Outcome A2', 'Desc', 'technical', T0);
    svc.createOutcome('product.b', 'Outcome B1', 'Desc', 'product', T0);

    const allA = svc.listOutcomes('product.a');
    assert.equal(allA.values.length, 2);

    const all = svc.listOutcomes();
    assert.equal(all.values.length, 3);
  });
});
