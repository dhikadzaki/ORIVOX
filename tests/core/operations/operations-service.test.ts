import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createOpsService } from '../../../src/core/operations/index.js';

const T0 = '2026-01-01T00:00:00.000Z';

describe('Operations Service (4.6H-4.6W)', () => {
  it('manages anomaly lifecycle (4.6H)', () => {
    const svc = createOpsService();
    svc.recordAnomaly({
      anomalyId: 'anomaly.1', serviceId: 'svc.api', type: 'latency',
      severity: 'warning', metric: 'p99', observedValue: 2000, expectedMin: 100,
      expectedMax: 500, confidence: 0.8, detectedAt: T0, suppressed: false,
      metadata: {},
    });
    assert.equal(svc.listAnomalies('svc.api').values.length, 1);
  });

  it('manages incident lifecycle (4.6I)', () => {
    const svc = createOpsService();
    svc.createIncident({
      schemaVersion: '1.0', incidentId: 'inc.1', title: 'API down',
      status: 'detected', severity: 'SEV1', priority: 1,
      affectedServiceIds: ['svc.api'], affectedEnvironmentIds: [],
      detectionSource: 'monitoring', symptom: 'Timeout', impact: 'All users',
      customerImpact: 'Cannot use platform', businessImpact: 'Revenue loss',
      detectedAt: T0, escalationLevel: 1, timeline: [], metadata: {},
    });
    assert.equal(svc.listIncidents().values.length, 1);
    svc.updateIncidentStatus('inc.1', 'resolved', T0);
    assert.equal(svc.listIncidents('resolved').values.length, 1);
  });

  it('manages post-incident review lifecycle (4.6L)', () => {
    const svc = createOpsService();
    const review = {
      reviewId: 'rev.1', incidentId: 'inc.1', status: 'draft' as const,
      impactSummary: 'API downtime for 30 minutes',
      detectionAnalysis: 'Monitoring alert', responseAnalysis: 'Page on-call',
      recoveryAnalysis: 'Restarted service',
      rootCauseRefs: ['hyp.2'], contributingFactors: ['Missing health check'],
      whatWentWell: ['Fast detection'], whatWentWrong: ['No runbook'],
      actionItems: [{ actionId: 'act.1', description: 'Add runbook', owner: 'team', priority: 'high' as const, targetDate: '2026-02-01', status: 'open' as const, metadata: {} }],
      createdAt: T0, metadata: {},
    };
    svc.createReview(review);
    assert.equal(svc.listReviews('inc.1').values.length, 1);
    assert.equal(svc.listReviews().values.length, 1);

    const completed = svc.completeReview('rev.1', '2026-01-02T00:00:00.000Z');
    assert.equal(completed.ok, true);
    assert.equal(completed.value?.status, 'completed');
    assert.equal(completed.value?.completedAt, '2026-01-02T00:00:00.000Z');
  });

  it('proposes root cause hypothesis (4.6J)', () => {
    const svc = createOpsService();
    svc.proposeHypothesis({
      hypothesisId: 'hyp.1', incidentId: 'inc.1',
      title: 'Memory leak in API gateway', status: 'proposed',
      evidence: ['heap dump'], conflictingEvidence: [],
      confidence: 0.6, deploymentCorrelation: ['deploy.1'],
      codeChangeCorrelation: [], proposedAt: T0, metadata: {},
    });
    assert.equal(svc.confirmHypothesis('hyp.1').ok, false);
    assert.equal(svc.confirmHypothesis('hyp.1').errors[0].code, 'INSUFFICIENT_CONFIDENCE');

    svc.proposeHypothesis({
      hypothesisId: 'hyp.2', incidentId: 'inc.2',
      title: 'High memory usage', status: 'proposed',
      evidence: ['metrics'], conflictingEvidence: [],
      confidence: 0.85, deploymentCorrelation: [],
      codeChangeCorrelation: [], proposedAt: T0, metadata: {},
    });
    assert.equal(svc.confirmHypothesis('hyp.2').ok, true);

    assert.equal(svc.confirmHypothesis('hyp.2').ok, false);
    assert.equal(svc.confirmHypothesis('hyp.2').errors[0].code, 'ALREADY_CONFIRMED');
  });

  it('manages remediation, flags, experiments, maintenance, cost, security, privacy', () => {
    const svc = createOpsService();

    svc.proposeRemediation({
      candidateId: 'rem.1', incidentId: 'inc.1', type: 'rollback',
      title: 'Rollback deploy.1', riskLevel: 'medium',
      expectedImpact: 'Restore service', reversible: true,
      requiredCapability: 'deployment.rollback', requiresApproval: true,
      precondition: 'Approval from on-call', validationPlan: 'Run smoke tests',
      rollbackPlan: 'Revert to previous version', createdAt: T0, metadata: {},
    });
    assert.equal(svc.listRemediations('inc.1').values.length, 1);

    svc.createFlag({ flagId: 'flag.1', name: 'new-ui', type: 'release', status: 'active', enabled: true, environmentScope: ['production'], tenantScope: ['default'], rolloutPercentage: 50, dependencies: [], owner: 'team', metadata: {} });
    assert.equal(svc.evaluateFlag('flag.1').value, true);

    svc.createExperiment({ experimentId: 'exp.1', name: 'New UI A/B', hypothesis: 'New UI increases retention', status: 'draft', primaryMetricId: 'retention', guardrailMetricIds: ['error_rate'], controlVariant: 'control', treatmentVariant: 'treatment', allocationPercent: 10, minimumSampleSize: 1000, startCondition: '', stopCondition: '', result: 'not_analyzed', contaminated: false, guardrailViolated: false, metadata: {} });
    svc.updateExperimentResult('exp.1', 'significant_positive', 0.95);

    svc.proposeMaintenance({ candidateId: 'maint.1', type: 'dependency', title: 'Upgrade lodash', description: 'Security patch', urgency: 3, aging: 30, debtInterest: 'Security risk', impact: 'Low', remediationEstimateHours: 2, riskLevel: 'low', requiresApproval: false, detectedAt: T0, metadata: {} });
    assert.equal(svc.listMaintenance('dependency').values.length, 1);

    svc.recordCost({ costId: 'cost.1', serviceId: 'svc.api', category: 'compute', amount: 150, currency: 'USD', periodStart: T0, periodEnd: T0, metadata: {} });
    assert.equal(svc.listCosts('svc.api').values.length, 1);

    svc.recordSecuritySignal({ signalId: 'sec.1', type: 'vulnerability', title: 'CVE-2026-1234', severity: 'high', exploitability: 7, affectedAsset: 'lib-auth', exposureWindow: T0, detectedAt: T0, metadata: {} });
    svc.recordPrivacySignal({ signalId: 'priv.1', type: 'retention_violation', dataCategory: 'pii', sensitivity: 'high', owner: 'dpo', detectedAt: T0, metadata: {} });
    svc.proposeEvolution({ proposalId: 'evol.1', title: 'Improve routing', candidateType: 'routing', observedProblem: 'High latency', supportingEvidence: ['metrics'], expectedImprovement: '30% faster', successMetricIds: ['latency'], riskLevel: 'medium', affectedComponent: 'router', securityImpact: 'None', costImpact: 'Low', rollbackStrategy: 'Revert routing config', requiresApproval: true, proposedAt: T0, metadata: {} });
    svc.createPortfolio({ portfolioId: 'port.1', name: 'Core Platform', productIds: ['product.1'], projectIds: [], serviceIds: ['svc.api'], owner: 'platform-team', healthStatus: 'healthy', metadata: {} });
    svc.recordSimulation({ simulationId: 'sim.1', type: 'failure', targetServiceId: 'svc.api', scenario: 'DB failure', result: 'passed', unexpectedBehavior: [], resilienceFindings: ['DB auto-recovery works'], executedAt: T0, metadata: {} });
  });
});
