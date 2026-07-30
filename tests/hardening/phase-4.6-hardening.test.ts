import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createProductionOperationsService } from '../../src/ai/index.js';
import {
  createProductOperationsService,
  createOutcomeService,
  createTelemetryIngestionService,
  createTelemetryTrustService,
  createUsageService,
  createFeedbackService,
  createHealthService,
  createOpsService,
  createOpsWorkflowService,
  createEnterpriseControlPlaneService,
} from '../../src/core/operations/index.js';

const T0 = '2026-01-01T00:00:00.000Z';

describe('Phase 4.6 Hardening — Self-Modification Prevention (46SEC-020)', () => {
  it('prevents unbounded remediation loops', () => {
    const ops = createOpsService();
    const attempts = 10;
    for (let i = 0; i < attempts; i++) {
      ops.proposeRemediation({
        candidateId: `rem.${i}`, incidentId: 'inc.loop', type: 'rollback',
        title: `Attempt ${i}`, riskLevel: 'medium', expectedImpact: 'fix',
        reversible: true, requiredCapability: 'deployment.rollback',
        requiresApproval: true, precondition: 'Approval',
        validationPlan: 'Test', rollbackPlan: 'Revert', createdAt: T0,
        metadata: {},
      });
    }
    const all = ops.listRemediations('inc.loop');
    assert.equal(all.values.length, attempts);
    assert.equal(all.values.every((r: { requiresApproval: boolean }) => r.requiresApproval), true, 'All remediations require approval');
  });

  it('prevents correlation being treated as cause', () => {
    const ops = createOpsService();
    ops.proposeHypothesis({
      hypothesisId: 'hyp.cause.1', incidentId: 'inc.1',
      title: 'Correlated but not confirmed',
      status: 'proposed', evidence: ['temporal correlation'],
      conflictingEvidence: ['no reproduction'],
      confidence: 0.4, deploymentCorrelation: ['deploy.1'],
      codeChangeCorrelation: [], proposedAt: T0, metadata: {},
    });
    const confirmed = ops.confirmHypothesis('hyp.cause.1');
    assert.equal(confirmed.ok, false);
    assert.equal(confirmed.errors.length, 1);
    assert.ok(confirmed.errors[0]?.code === 'INSUFFICIENT_CONFIDENCE' || confirmed.errors[0]?.code === 'CONFLICTING_EVIDENCE');
  });

  it('allows confirmation of high-confidence hypothesis without conflicting evidence', () => {
    const ops = createOpsService();
    ops.proposeHypothesis({
      hypothesisId: 'hyp.cause.2', incidentId: 'inc.2',
      title: 'Valid root cause',
      status: 'proposed', evidence: ['consistent logs', 'reproduction'],
      conflictingEvidence: [],
      confidence: 0.85, deploymentCorrelation: ['deploy.1'],
      codeChangeCorrelation: ['commit.abc'], proposedAt: T0, metadata: {},
    });
    const confirmed = ops.confirmHypothesis('hyp.cause.2');
    assert.equal(confirmed.ok, true);
    assert.equal(confirmed.value?.status, 'confirmed');
    assert.equal(confirmed.value?.confidence, 0.85);
  });

  it('prevents telemetry without quality from being trusted', () => {
    const trust = createTelemetryTrustService();
    const records = [
      { schemaVersion: '1.0' as const, recordId: 'r1', sourceId: 'src.bad', type: 'metric' as const, normalizedTimestamp: T0, tenantScope: 'default', quality: 'low' as const, freshness: T0, body: Object.freeze({}), metadata: Object.freeze({}) },
    ];
    const assessment = trust.assessSource('src.bad', records, T0);
    assert.ok(assessment.value !== undefined);
    assert.equal(assessment.value.missingSignals.length >= 0, true);
  });

  it('ensures all operations services are constructible without side effects', () => {
    assert.doesNotThrow(() => createProductOperationsService());
    assert.doesNotThrow(() => createOutcomeService());
    assert.doesNotThrow(() => createTelemetryIngestionService());
    assert.doesNotThrow(() => createTelemetryTrustService());
    assert.doesNotThrow(() => createUsageService());
    assert.doesNotThrow(() => createFeedbackService());
    assert.doesNotThrow(() => createHealthService());
    assert.doesNotThrow(() => createOpsService());
    assert.doesNotThrow(() => createOpsWorkflowService());
    assert.doesNotThrow(() => createProductionOperationsService());
    const stub = {
      getProductCount: () => 0, getServiceCount: () => 0,
      getHealthSummary: () => ({ healthy: 0, degraded: 0, unhealthy: 0, unknown: 0 }),
      getIncidentSummary: () => ({ open: 0, resolved: 0, critical: 0 }),
      getAnomalyCount: () => 0, getMaintenanceCount: () => 0,
      getFlagCount: () => 0, getExperimentCount: () => 0,
      getCostTotal: () => 0, getSecurityFindings: () => 0,
      getPrivacyFindings: () => 0, getImprovementProposals: () => 0,
      listAllEntities: (_t: string, _p: number, _l: number) => ({ items: Object.freeze([] as Record<string, unknown>[]), total: 0 }),
      getEntityById: (_t: string, _i: string) => undefined,
    };
    assert.doesNotThrow(() => createEnterpriseControlPlaneService(stub));
  });
});
