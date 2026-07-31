import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createConstitutionalService } from '../../../src/core/constitution/service.js';

const T0 = '2026-01-01T00:00:00.000Z';

describe('Constitutional Intelligence (4.9A-4.9Y)', () => {
  it('4.9A: creates constitutional charter', () => {
    const svc = createConstitutionalService();
    const r = svc.charter.create({ charterId: 'ch.1', version: '1.0', name: 'ORIVOX Constitution', status: 'draft', ownerId: 'owner.1', organizationId: 'org.1', preamble: 'We the agents...', createdAt: T0, updatedAt: T0 });
    assert.equal(r.ok, true);
    assert.equal(svc.charter.get('ch.1').value?.name, 'ORIVOX Constitution');
  });

  it('4.9B: manages articles and invariants', () => {
    const svc = createConstitutionalService();
    assert.equal(svc.articles.addArticle({ articleId: 'art.1', charterId: 'ch.1', type: 'invariant', title: 'Human supremacy', body: 'No model shall self-authorize.', precedence: 1, status: 'active', createdAt: T0 }).ok, true);
    assert.equal(svc.articles.addInvariant({ invariantId: 'inv.1', articleId: 'art.1', name: 'No self-authorization', expression: 'model.authority == null', severity: 'critical', evaluator: 'deterministic', status: 'active' }).ok, true);
    assert.equal(svc.articles.listInvariants().values.length, 1);
  });

  it('4.9C: manages authority domains', () => {
    const svc = createConstitutionalService();
    assert.equal(svc.authority.createDomain({ domainId: 'dom.1', name: 'Deploy', organizationId: 'org.1', type: 'execute', scope: 'production', source: 'constitution' }).ok, true);
    assert.equal(svc.authority.grant({ grantId: 'g.1', domainId: 'dom.1', granteeId: 'user.1', granteeType: 'user', restrictions: [], grantedAt: T0 }).ok, true);
    assert.equal(svc.authority.checkConflict().ok, true);
  });

  it('4.9D: adds checks and balances', () => {
    const svc = createConstitutionalService();
    assert.equal(svc.checks.addRule({ ruleId: 'cb.1', name: 'Deploy approval', requireDualControl: true, requireMultiApproval: 2, requireIndependentReview: true, requireQuorum: 0, allowVeto: true, reviewTimeout: '24h', escalationPath: ['cto'] }).ok, true);
  });

  it('4.9E: manages meta-policies', () => {
    const svc = createConstitutionalService();
    assert.equal(svc.metaPolicy.create({ policyId: 'mp.1', name: 'Data retention', author: 'dpo', lifecycle: 'proposed', impact: 'Compliance', compatibility: ['GDPR'] }).ok, true);
  });

  it('4.9F: manages amendments', () => {
    const svc = createConstitutionalService();
    assert.equal(svc.amendments.propose({ amendmentId: 'am.1', charterId: 'ch.1', rationale: 'Update', affectedArticles: ['art.1'], affectedInvariants: [], compatibilityImpact: 'None', securityImpact: 'None', tenantImpact: 'None', organizationImpact: 'None', status: 'proposed', createdAt: T0 }).ok, true);
    assert.equal(svc.amendments.approve('am.1', 'owner.1').ok, true);
    assert.equal(svc.amendments.approve('am.1', '').ok, false);
  });

  it('4.9G: records decision assurance', () => {
    const svc = createConstitutionalService();
    assert.equal(svc.assurance.record({ recordId: 'da.1', decisionId: 'dec.1', authorityValid: true, evidenceComplete: true, alternativesComplete: true, rejectedAlternatives: [], riskValidated: true, policyCompliant: true, constitutionalCompliant: true, approvalValid: true, legitimacyStatus: 'valid', checkedAt: T0 }).ok, true);
  });

  it('4.9H: manages formal invariants', () => {
    const svc = createConstitutionalService();
    assert.equal(svc.formal.add({ formalId: 'fi.1', invariantId: 'inv.1', precondition: 'user.role == admin', postcondition: 'deploy == ok', stateExpression: 'deploying', transitionExpression: 'deploying -> deployed', lastResult: 'pass' }).ok, true);
  });

  it('4.9I: long-horizon plan', () => {
    const svc = createConstitutionalService();
    assert.equal(svc.horizon.create({ planId: 'lh.1', missionId: 'm.1', horizon: '2030', checkpoints: [{ date: '2027', criterion: 'Revenue', met: false }], driftDetected: false, lastReview: T0 }).ok, true);
  });

  it('4.9J: institutional memory', () => {
    const svc = createConstitutionalService();
    assert.equal(svc.memory.record({ recordId: 'mem.1', category: 'decision', timestamp: T0, context: 'Chose AWS', evidence: 'econ.1', outcome: 'Successful', immutable: true }).ok, true);
  });

  it('4.9K: succession plan', () => {
    const svc = createConstitutionalService();
    assert.equal(svc.succession.create({ planId: 'sp.1', domainId: 'dom.1', primary: 'user.1', successors: ['user.2', 'user.3'], condition: 'Absence > 7d', status: 'active' }).ok, true);
  });

  it('4.9L: rights profile', () => {
    const svc = createConstitutionalService();
    assert.equal(svc.rights.create({ profileId: 'rp.1', partyId: 'tenant.1', partyType: 'tenant', rights: [{ type: 'data_access', scope: 'self', nonNegotiable: true }], consents: [] }).ok, true);
  });

  it('4.9M: obligations', () => {
    const svc = createConstitutionalService();
    assert.equal(svc.obligations.create({ obligationId: 'ob.1', actorId: 'user.1', type: 'reporting', condition: 'End of quarter', deadline: '2026-03-31', status: 'pending' }).ok, true);
  });

  it('4.9N: appeal lifecycle', () => {
    const svc = createConstitutionalService();
    assert.equal(svc.appeals.submit({ appealId: 'ap.1', decisionId: 'dec.1', appellant: 'user.1', grounds: 'Unfair', evidence: ['audit.1'], status: 'submitted' }).ok, true);
    assert.equal(svc.appeals.decide('ap.1', 'upheld', 'reviewer.1').ok, true);
    assert.equal(svc.appeals.decide('ap.1', 'upheld', 'reviewer.1').value?.status, 'decided');
  });

  it('4.9O: dispute resolution', () => {
    const svc = createConstitutionalService();
    assert.equal(svc.disputes.create({ disputeId: 'ds.1', parties: ['org.a', 'org.b'], subject: 'Data sharing', evidence: ['contract.1'], status: 'open' }).ok, true);
    assert.equal(svc.disputes.resolve('ds.1', 'Mutual agreement').ok, true);
  });

  it('4.9P: accountability', () => {
    const svc = createConstitutionalService();
    assert.equal(svc.accountability.create({ caseId: 'ac.1', actorId: 'user.1', action: 'Deleted data', authorityEvidence: 'auth.1', policyEvidence: 'pol.1', finding: 'Unauthorized', severity: 'high', correctiveAction: 'Restore', status: 'open' }).ok, true);
  });

  it('4.9Q: certification', () => {
    const svc = createConstitutionalService();
    assert.equal(svc.certification.certify({ certId: 'ce.1', agentId: 'agent.1', modelId: 'llama-3.3', role: 'analyst', capabilityScope: ['analyze'], riskLevel: 'low', evalRef: 'eval.1', status: 'active', expiresAt: '2027-01-01', modelVersion: '1.0', providerId: 'groq' }).ok, true);
  });

  it('4.9R: autonomy boundary', () => {
    const svc = createConstitutionalService();
    assert.equal(svc.autonomy.set({ boundaryId: 'ab.1', agentId: 'agent.1', level: 'recommend', allowedActions: ['read'], prohibitedActions: ['write'], maxDuration: '1h', maxIterations: 10, maxCost: 100, maxDelegationDepth: 0, killSwitchAuthority: 'admin' }).ok, true);
  });

  it('4.9S: self-improvement proposal', () => {
    const svc = createConstitutionalService();
    assert.equal(svc.improvement.propose({ proposalId: 'si.1', targetComponent: 'policy-engine', changeDescription: 'Optimize', evidenceThreshold: 0.9, evaluationRef: 'eval.1', simulationRef: 'sim.1', status: 'proposed' }).ok, true);
  });

  it('4.9T: emergency powers', () => {
    const svc = createConstitutionalService();
    assert.equal(svc.emergency.declare({ emergencyId: 'em.1', type: 'outage', declaredBy: 'admin', scope: ['prod'], permittedActions: ['rollback'], prohibitedActions: ['deploy'], status: 'active', declaredAt: T0, expiresAt: '2027-01-02T00:00:00.000Z' }).ok, true);
    assert.equal(svc.emergency.revoke('em.1').ok, true);
  });

  it('4.9U: abuse detection', () => {
    const svc = createConstitutionalService();
    assert.equal(svc.abuse.report({ signalId: 'ab.1', type: 'authority_misuse', severity: 'high', description: 'Self-grant', evidence: 'log.1', status: 'detected' }).ok, true);
  });

  it('4.9V: transparency', () => {
    const svc = createConstitutionalService();
    assert.equal(svc.transparency.generate({ artifactId: 'tr.1', type: 'decision_summary', audience: 'organization', content: 'Decision: Approve budget', redacted: false, generatedAt: T0 }).ok, true);
  });

  it('4.9W: sovereign trust', () => {
    const svc = createConstitutionalService();
    assert.equal(svc.trust.register({ profileId: 'st.1', organizationId: 'org.1', keyRef: 'key.1', algorithm: 'Ed25519', status: 'active' }).ok, true);
  });

  it('4.9X: constitutional simulation', () => {
    const svc = createConstitutionalService();
    assert.equal(svc.simulation.run({ simulationId: 'si.1', scenario: 'Compromised admin', expectedInvariants: ['inv.1'], failureInjections: ['admin.self-grant'], result: 'passed', findings: [], resilienceScore: 0.95, executedAt: T0 }).ok, true);
  });

  it('4.9Y: governance health', () => {
    const svc = createConstitutionalService();
    assert.equal(svc.health.assess({ assessmentId: 'gh.1', organizationId: 'org.1', activeInvariants: 10, openAppeals: 0, openDisputes: 0, activeEmergencies: 0, certifiedAgents: 3, abuseSignals: 0, overallHealth: 'healthy', assessedAt: T0 }).ok, true);
  });
});
