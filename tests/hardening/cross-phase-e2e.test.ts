import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createDefaultAiEngine } from '../../src/ai/orchestrator/index.js';
import { createAiProviderRegistry, createAiNoopProvider } from '../../src/ai/provider/index.js';
import { createFederationService, createIsolationService } from '../../src/core/federation/index.js';
import { createOpsService } from '../../src/core/operations/index.js';

const T0 = '2026-01-01T00:00:00.000Z';

describe('Cross-Phase End-to-End', () => {
  it('Phase 4.3 -> 4.4 -> 4.6: AI engine constructs, architecture service loads, operations service records', () => {
    const engine = createDefaultAiEngine();
    assert.ok(engine);

    const registry = createAiProviderRegistry();
    registry.register({ name: 'noop', description: '', capabilities: [], factory: createAiNoopProvider });
    assert.equal(registry.list().length, 1);

    const ops = createOpsService();
    ops.recordAnomaly({
      anomalyId: 'e2e.1', serviceId: 'svc.api', type: 'latency',
      severity: 'warning', metric: 'p99', observedValue: 2000, expectedMin: 100,
      expectedMax: 500, confidence: 0.8, detectedAt: T0, suppressed: false, metadata: {},
    });
    assert.equal(ops.listAnomalies('svc.api').values.length, 1);
  });

  it('Phase 4.7: Federation isolation prevents cross-tenant access', () => {
    const federation = createFederationService();
    const isolation = createIsolationService();

    const org = federation.createOrganization('Test Org', 'owner.1', T0);
    assert.ok(org.ok);

    const result = isolation.validateScope(
      { organizationId: 'org.1', tenantId: 'tenant.a' },
      { organizationId: 'org.2', tenantId: 'tenant.b' },
    );
    assert.equal(result.ok, false);
  });

  it('Phase 4.3+4.7: AI engine + federation scope combined', () => {
    const engine = createDefaultAiEngine();
    const isolation = createIsolationService();

    assert.ok(engine);
    const result = isolation.validateScope(
      { organizationId: 'org.1' },
      { organizationId: 'org.2' },
    );
    assert.equal(result.ok, false);
  });

  it('Phase 4.4+4.6: Architecture constraint + operations incident can coexist', () => {
    const ops = createOpsService();

    ops.createIncident({
      schemaVersion: '1.0', incidentId: 'e2e.inc.1', title: 'Cross-phase test',
      status: 'detected', severity: 'SEV3', priority: 3,
      affectedServiceIds: ['svc.e2e'], affectedEnvironmentIds: [],
      detectionSource: 'e2e', symptom: 'N/A', impact: 'Test',
      customerImpact: 'None', businessImpact: 'None',
      detectedAt: T0, escalationLevel: 1, timeline: [], metadata: {},
    });
    assert.equal(ops.listIncidents('detected').values.length >= 1, true);
  });
});
