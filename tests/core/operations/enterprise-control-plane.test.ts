import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createEnterpriseControlPlaneService } from '../../../src/core/operations/index.js';

const T0 = '2026-01-01T00:00:00.000Z';

const stubDeps = (overrides: Record<string, unknown> = {}) => ({
  getProductCount: () => 0, getServiceCount: () => 0,
  getHealthSummary: () => ({ healthy: 0, degraded: 0, unhealthy: 0, unknown: 0 }),
  getIncidentSummary: () => ({ open: 0, resolved: 0, critical: 0 }),
  getAnomalyCount: () => 0, getMaintenanceCount: () => 0,
  getFlagCount: () => 0, getExperimentCount: () => 0,
  getCostTotal: () => 0, getSecurityFindings: () => 0,
  getPrivacyFindings: () => 0, getImprovementProposals: () => 0,
  listAllEntities: (_type: string, _page: number, _limit: number) => ({ items: Object.freeze([] as Record<string, unknown>[]), total: 0 }),
  getEntityById: (_type: string, _id: string) => undefined as Record<string, unknown> | undefined,
  ...overrides,
});

describe('Enterprise Control Plane (4.6Y)', () => {
  it('generates operational report with stub deps', () => {
    const svc = createEnterpriseControlPlaneService(stubDeps({
      getProductCount: () => 3,
      getServiceCount: () => 7,
      getHealthSummary: () => ({ healthy: 5, degraded: 1, unhealthy: 1, unknown: 0 }),
      getIncidentSummary: () => ({ open: 2, resolved: 10, critical: 1 }),
      getAnomalyCount: () => 4,
      getSecurityFindings: () => 3,
      getCostTotal: () => 1500,
    }));
    const report = svc.generateReport('tenant.001', T0);
    assert.equal(report.ok, true);
    assert.equal(report.value?.productCount, 3);
    assert.equal(report.value?.serviceCount, 7);
    assert.equal(report.value?.healthSummary.healthy, 5);
    assert.equal(report.value?.incidentSummary.open, 2);
    assert.equal(report.value?.anomalyCount, 4);
    assert.equal(report.value?.costTotal, 1500);
  });

  it('paginates entity lists', () => {
    const svc = createEnterpriseControlPlaneService(stubDeps({
      listAllEntities: (_type: string, page: number, limit: number) => {
        const all = Object.freeze([{ id: '1' }, { id: '2' }, { id: '3' }, { id: '4' }, { id: '5' }]);
        const start = (page - 1) * limit;
        return { items: Object.freeze(all.slice(start, start + limit)), total: all.length };
      },
      getEntityById: (_type: string, id: string) => (id === '1' ? { id: '1', name: 'Entity 1' } : undefined),
    }));

    const page1 = svc.listEntities('products', { page: 1, limit: 2 });
    assert.equal(page1.ok, true);
    assert.equal(page1.value?.items.length, 2);
    assert.equal(page1.value?.totalPages, 3);

    const entity = svc.getEntity('products', '1');
    assert.equal(entity.ok, true);
    assert.equal((entity.value as Record<string, unknown>)?.name, 'Entity 1');

    const missing = svc.getEntity('products', '99');
    assert.equal(missing.ok, false);
    assert.equal(missing.errors[0]?.code, 'ENTITY_NOT_FOUND');
  });

  it('resolves tenant scope from auth', () => {
    const svc = createEnterpriseControlPlaneService(stubDeps());
    const scope = svc.getTenantScope({ tenantScope: 'acme-corp', role: 'admin' });
    assert.equal(scope, 'acme-corp');
  });
});
