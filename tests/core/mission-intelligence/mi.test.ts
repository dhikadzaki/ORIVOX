import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createMissionIntelligenceService } from '../../../src/core/mission-intelligence/service.js';

const T0 = '2026-01-01T00:00:00.000Z';

describe('Mission Intelligence (4.8B-4.8X)', () => {
  /* 4.8B */
  it('manages strategic objectives (4.8B)', () => {
    const svc = createMissionIntelligenceService();
    const obj = svc.objectives.create({
      objectiveId: 'obj.1', missionId: 'm.1', title: 'Grow revenue',
      description: '', type: 'growth', status: 'active', priority: 'high',
      owner: 'user.1', timeHorizon: '2026-Q4', keyResults: [],
      dependencies: [], createdAt: T0, updatedAt: T0,
    });
    assert.equal(obj.ok, true);
    assert.equal(svc.objectives.listByMission('m.1').values.length, 1);
    assert.equal(svc.objectives.updateStatus('obj.1', 'completed').ok, true);
  });

  /* 4.8C */
  it('assesses strategic context (4.8C)', () => {
    const svc = createMissionIntelligenceService();
    const ctx = svc.context.assess({
      contextId: 'ctx.1', missionId: 'm.1',
      factors: [{ factorId: 'f.1', category: 'market', description: 'Demand growth', source: 'analyst', confidence: 0.8, freshness: T0, impact: 'positive' }],
      assessedAt: T0, expiresAt: '2026-07-01',
    });
    assert.equal(ctx.ok, true);
    assert.equal(svc.context.getByMission('m.1').values.length, 1);
  });

  /* 4.8D */
  it('manages decisions (4.8D)', () => {
    const svc = createMissionIntelligenceService();
    const d = svc.decisions.propose({
      decisionId: 'dec.1', missionId: 'm.1', type: 'strategic',
      title: 'Choose platform', owner: 'user.1', authority: 'cto',
      alternatives: [{ alternativeId: 'alt.1', title: 'AWS', description: '', criteria: [], risk: 'Low', expectedOutcome: 'Good', uncertainty: 0.2 }],
      rejectedAlternatives: [], proposal: 'AWS', record: '', status: 'proposed',
      irreversibility: 'reversible', createdAt: T0,
    });
    assert.equal(d.ok, true);
    assert.equal(svc.decisions.approve('dec.1', 'cto').ok, true);
    assert.equal(svc.decisions.get('dec.1').value?.status, 'approved');
  });

  /* 4.8E */
  it('runs scenarios (4.8E)', () => {
    const svc = createMissionIntelligenceService();
    const s = svc.scenarios.run({
      scenarioId: 's.1', decisionId: 'dec.1', type: 'baseline',
      name: 'Base case', variables: [], assumptions: [], constraints: [],
      result: 'Stable growth', confidence: 0.7, limitations: [], executedAt: T0,
    });
    assert.equal(s.ok, true);
  });

  /* 4.8F */
  it('records uncertainty and forecasts (4.8F)', () => {
    const svc = createMissionIntelligenceService();
    assert.equal(svc.uncertainty.record({ recordId: 'u.1', type: 'known_unknown', description: 'Market size', probabilityRange: [0.3, 0.7], confidenceRange: [0.5, 0.9] }).ok, true);
    assert.equal(svc.uncertainty.forecast({ forecastId: 'f.1', objectiveId: 'obj.1', horizon: '2026-Q4', value: 100, source: 'analyst', version: '1', accuracy: 0, createdAt: T0, staleAt: '2026-07-01' }).ok, true);
  });

  /* 4.8G */
  it('manages risks and opportunities (4.8G)', () => {
    const svc = createMissionIntelligenceService();
    assert.equal(svc.risk.register({ riskId: 'r.1', missionId: 'm.1', category: 'strategic', title: 'Competition', likelihood: 0.6, impact: 0.8, exposure: 0.48, owner: 'user.1', trigger: 'New entrant', mitigation: 'Monitor', contingency: 'Pivot', residualRisk: 0.2, status: 'identified', dependencies: [] }).ok, true);
    assert.equal(svc.risk.listByMission('m.1').values.length, 1);
  });

  /* 4.8H */
  it('manages resources (4.8H)', () => {
    const svc = createMissionIntelligenceService();
    assert.equal(svc.resource.createPool({ poolId: 'pool.1', organizationId: 'org.1', type: 'human', capacity: 10, available: 10, constraints: [] }).ok, true);
    assert.equal(svc.resource.allocate({ allocationId: 'a.1', poolId: 'pool.1', initiativeId: 'init.1', amount: 3, period: '2026-Q1' }).ok, true);
  });

  /* 4.8I */
  it('manages budgets (4.8I)', () => {
    const svc = createMissionIntelligenceService();
    assert.equal(svc.budget.createPlan({ planId: 'plan.1', missionId: 'm.1', period: '2026', owner: 'user.1', total: 100000, contingency: 10000 }).ok, true);
    assert.equal(svc.budget.allocate({ allocationId: 'alloc.1', planId: 'plan.1', targetId: 'init.1', committed: 50000, consumed: 0, forecast: 50000 }).ok, true);
    assert.equal(svc.budget.allocate({ allocationId: 'alloc.2', planId: 'plan.1', targetId: 'init.2', committed: 60000, consumed: 0, forecast: 60000 }).ok, false);
  });

  /* 4.8J */
  it('manages portfolio (4.8J)', () => {
    const svc = createMissionIntelligenceService();
    assert.equal(svc.portfolio.add({ itemId: 'pi.1', initiativeId: 'init.1', valueScore: 8, riskScore: 3, costScore: 5, urgencyScore: 7, dependencyScore: 2, mandatory: false, recommendation: 'Proceed' }).ok, true);
    assert.equal(svc.portfolio.list().values.length, 1);
  });

  /* 4.8K */
  it('manages programs and initiatives (4.8K)', () => {
    const svc = createMissionIntelligenceService();
    assert.equal(svc.programs.createInitiative({ initiativeId: 'init.1', programId: 'prog.1', name: 'Platform migration', status: 'draft', owner: 'user.1', dependencies: [], startBy: T0, deadline: '2026-06-01' }).ok, true);
    assert.equal(svc.programs.updateStatus('init.1', 'in_progress').ok, true);
    assert.equal(svc.programs.addMilestone({ milestoneId: 'ms.1', initiativeId: 'init.1', name: 'Phase 1', deliverable: 'Design doc', dueDate: '2026-03-01', status: 'pending' }).ok, true);
  });

  /* 4.8L */
  it('manages policy objectives (4.8L)', () => {
    const svc = createMissionIntelligenceService();
    assert.equal(svc.policy.create({ policyId: 'pol.1', missionId: 'm.1', name: 'Data retention', controlOwner: 'dpo', purpose: 'Compliance', status: 'active', effectiveness: 0.9 }).ok, true);
  });

  /* 4.8M */
  it('manages compliance (4.8M)', () => {
    const svc = createMissionIntelligenceService();
    assert.equal(svc.compliance.register({ obligationId: 'obl.1', missionId: 'm.1', source: 'GDPR', jurisdiction: 'EU', owner: 'dpo', status: 'compliant', evidenceRefs: ['audit.1'] }).ok, true);
  });

  /* 4.8N */
  it('manages organization (4.8N)', () => {
    const svc = createMissionIntelligenceService();
    assert.equal(svc.org.addUnit({ unitId: 'unit.1', organizationId: 'org.1', type: 'team', name: 'Platform', owner: 'user.1' }).ok, true);
    assert.equal(svc.org.assign({ assignmentId: 'as.1', unitId: 'unit.1', role: 'Lead', accountable: 'user.1', responsible: 'user.2', consulted: ['user.3'], informed: ['user.4'] }).ok, true);
  });

  /* 4.8O */
  it('manages knowledge graph (4.8O)', () => {
    const svc = createMissionIntelligenceService();
    assert.equal(svc.knowledgeGraph.addRelation({ relationId: 'rel.1', sourceId: 'm.1', targetId: 'obj.1', relationType: 'mission_objective', confidence: 0.9, provenance: 'system' }).ok, true);
  });

  /* 4.8P */
  it('manages conflicts (4.8P)', () => {
    const svc = createMissionIntelligenceService();
    assert.equal(svc.conflict.record({ conflictId: 'conf.1', parties: ['org.a', 'org.b'], positions: ['Keep', 'Change'], interests: ['Stability', 'Speed'], constraints: [], status: 'open' }).ok, true);
    assert.equal(svc.conflict.resolve('conf.1', 'Compromise agreed').ok, true);
  });

  /* 4.8Q */
  it('manages cross-org missions (4.8Q)', () => {
    const svc = createMissionIntelligenceService();
    assert.equal(svc.crossOrg.create({ missionId: 'fm.1', participatingOrgs: ['org.a', 'org.b'], sharedObjectives: ['obj.x'], authorityBoundary: 'shared' }).ok, true);
  });

  /* 4.8R */
  it('manages early warnings (4.8R)', () => {
    const svc = createMissionIntelligenceService();
    assert.equal(svc.warning.add({ signalId: 'sig.1', source: 'monitoring', confidence: 0.9, freshness: T0, threshold: 90, currentValue: 85, status: 'normal' }).ok, true);
  });

  /* 4.8S */
  it('manages adaptive plans (4.8S)', () => {
    const svc = createMissionIntelligenceService();
    assert.equal(svc.adaptivePlan.create({ planId: 'ap.1', missionId: 'm.1', version: 1, trigger: 'ASSUMPTION_INVALIDATED', scope: 'full', objectiveChanges: [], initiativeChanges: [], approved: false, maxCycles: 3, cycle: 1 }).ok, true);
    assert.equal(svc.adaptivePlan.create({ planId: 'ap.2', missionId: 'm.1', version: 2, trigger: 'ASSUMPTION_INVALIDATED', scope: 'partial', objectiveChanges: [], initiativeChanges: [], approved: false, maxCycles: 3, cycle: 3 }).ok, false);
  });

  /* 4.8T */
  it('generates executive briefs (4.8T)', () => {
    const svc = createMissionIntelligenceService();
    assert.equal(svc.brief.generate({ briefId: 'br.1', missionId: 'm.1', missionSummary: 'On track', objectiveSummaries: ['Obj1: 70%'], budgetSummary: 'Within budget', riskSummary: 'No critical', complianceSummary: 'All green', pendingDecisions: [], generatedAt: T0 }).ok, true);
  });

  /* 4.8U */
  it('manages crises (4.8U)', () => {
    const svc = createMissionIntelligenceService();
    assert.equal(svc.crisis.declare({ crisisId: 'cr.1', missionId: 'm.1', type: 'outage', severity: 'SEV1', status: 'declared', owner: 'user.1', scope: ['svc.api'], declaredAt: T0, expiresAt: '2026-01-02T00:00:00.000Z' }).ok, true);
    assert.equal(svc.crisis.resolve('cr.1').ok, true);
    assert.equal(svc.crisis.createPlan({ planId: 'cp.1', crisisId: 'cr.1', commandAuthority: 'user.1', emergencyDelegation: 'user.2', communicationPlan: 'Slack', continuityObjectives: ['Restore API'], recoveryPriority: ['svc.api'] }).ok, true);
  });

  /* 4.8V */
  it('manages digital twins (4.8V)', () => {
    const svc = createMissionIntelligenceService();
    assert.equal(svc.twin.create({ twinId: 'tw.1', organizationId: 'org.1', version: '1.0', projections: ['org', 'product'], freshness: T0, missingDataMarkers: [] }).ok, true);
  });

  /* 4.8W */
  it('manages mission execution (4.8W)', () => {
    const svc = createMissionIntelligenceService();
    assert.equal(svc.execution.create({ executionId: 'exec.1', missionId: 'm.1', stage: 'planning', status: 'authorized', capabilityRequirements: ['deploy'], permissionRequirements: ['prod'], approvalRequirements: ['cto'], budgetLimit: 50000, timeLimit: '2026-06-01', iterationLimit: 3, iteration: 0, preconditions: ['Budget approved'], completionConditions: ['All features done'], stopCondition: 'Budget exceeded' }).ok, true);
    assert.equal(svc.execution.updateStatus('exec.1', 'in_progress').ok, true);
    assert.equal(svc.execution.updateStatus('exec.1', 'completed').ok, true);
  });

  /* 4.8X */
  it('evaluates mission outcomes (4.8X)', () => {
    const svc = createMissionIntelligenceService();
    assert.equal(svc.outcome.evaluate({ outcomeId: 'out.1', missionId: 'm.1', status: 'success', expectedBenefits: ['Revenue +20%'], realizedBenefits: ['Revenue +18%'], costVariance: 0.05, timeVariance: 0.1, riskOutcomes: ['Managed'], unintendedConsequences: [], lessons: ['Start earlier'], evaluatedAt: T0 }).ok, true);
  });
});
