import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  createConfidence,
  createProvenance,
  createMetadata,
  createActor,
  createStakeholder,
  createBusinessRule,
  createConstraint,
  createEntity,
  createBoundedContext,
  createDomainEvent,
  createRisk,
  createRequirement,
  createClarificationQuestion,
  createDomainAnalysis,
} from '../../../src/core/requirements/domain-factories.js';
import {
  validateProvenance,
  validateActor,
  validateStakeholder,
  validateBusinessRule,
  validateConstraint,
  validateEntity,
  validateRisk,
  validateRequirement,
  validateClarificationQuestion,
  validateDomainAnalysis,
  DomainValidationError,
} from '../../../src/core/requirements/domain-validation.js';

describe('domain value objects', () => {
  it('createConfidence returns correct scores and labels', () => {
    assert.equal(createConfidence(0.95).label, 'high');
    assert.equal(createConfidence(0.5).label, 'medium');
    assert.equal(createConfidence(0.1).label, 'low');
    assert.equal(createConfidence(1.5).score, 1);
    assert.equal(createConfidence(-0.5).score, 0);
  });

  it('createProvenance sets fields correctly', () => {
    const p = createProvenance('user-stated', 0.9, 'openai', 'gpt-4');
    assert.equal(p.origin, 'user-stated');
    assert.equal(p.confidence, 0.9);
    assert.equal(p.provider, 'openai');
    assert.equal(p.model, 'gpt-4');
  });

  it('createProvenance without optional fields', () => {
    const p = createProvenance('deterministic', 0.7);
    assert.equal(p.origin, 'deterministic');
    assert.equal(p.provider, undefined);
    assert.equal(p.model, undefined);
  });

  it('createMetadata generates unique IDs and timestamps', () => {
    const meta = createMetadata('test-123', 'deterministic', '2026-01-01T00:00:00.000Z');
    assert.equal(meta.schemaVersion, 1);
    assert.equal(meta.analysisId, 'test-123');
    assert.equal(meta.source, 'deterministic');
    assert.equal(meta.createdAt, '2026-01-01T00:00:00.000Z');
    assert.equal(meta.updatedAt, meta.createdAt);
  });
});

describe('domain factories', () => {
  const prov = createProvenance('user-stated', 0.95);

  it('createActor with optional description', () => {
    const a = createActor('Customer', prov);
    assert.match(a.id, /^actor-/u);
    assert.equal(a.name, 'Customer');
    assert.equal(a.description, undefined);

    const b = createActor('Admin', prov, 'System administrator');
    assert.equal(b.description, 'System administrator');
  });

  it('createStakeholder with role', () => {
    const s = createStakeholder('Finance Team', prov, 'Budget owner');
    assert.match(s.id, /^stakeholder-/u);
    assert.equal(s.role, 'Budget owner');
  });

  it('createBusinessRule', () => {
    const r = createBusinessRule('Only admin may cancel orders', prov);
    assert.match(r.id, /^rule-/u);
    assert.equal(r.description, 'Only admin may cancel orders');
  });

  it('createConstraint', () => {
    const c = createConstraint('Must use PostgreSQL', 'technology', prov);
    assert.match(c.id, /^constraint-/u);
    assert.equal(c.constraintType, 'technology');
  });

  it('createEntity', () => {
    const e = createEntity('Order', prov, 'A customer order');
    assert.match(e.id, /^entity-/u);
    assert.equal(e.description, 'A customer order');
  });

  it('createBoundedContext', () => {
    const bc = createBoundedContext('Order Management', prov);
    assert.match(bc.id, /^context-/u);
  });

  it('createDomainEvent', () => {
    const ev = createDomainEvent('OrderSubmitted', prov);
    assert.match(ev.id, /^event-/u);
  });

  it('createRisk', () => {
    const r = createRisk('Database may be slow', 'medium', prov);
    assert.match(r.id, /^risk-/u);
    assert.equal(r.severity, 'medium');
  });

  it('createRequirement with references', () => {
    const req = createRequirement('functional', 'accepted', 'User must log in', prov, 'must', ['actor-1'], ['entity-1']);
    assert.match(req.id, /^req-/u);
    assert.equal(req.modality, 'must');
    assert.deepEqual(req.actorIds, ['actor-1']);
  });

  it('createClarificationQuestion', () => {
    const q = createClarificationQuestion('What database?', 'constraints', true, prov);
    assert.match(q.id, /^question-/u);
    assert.equal(q.required, true);
  });

  it('createDomainAnalysis builds empty analysis', () => {
    const meta = createMetadata('a1', 'deterministic');
    const a = createDomainAnalysis(meta);
    assert.equal(a.status, 'partial');
    assert.deepEqual(a.actors, []);
    assert.deepEqual(a.requirements, []);
    assert.deepEqual(a.clarificationQuestions, []);
  });

  it('createDomainAnalysis with overrides', () => {
    const meta = createMetadata('a2', 'deterministic');
    const actor = createActor('User', createProvenance('user-stated', 0.9));
    const a = createDomainAnalysis(meta, { projectGoal: 'Build system', actors: [actor] });
    assert.equal(a.projectGoal, 'Build system');
    assert.equal(a.actors.length, 1);
  });
});

describe('domain validation', () => {
  const validProv = { origin: 'user-stated', confidence: 0.9 };

  it('accepts valid provenance', () => {
    validateProvenance(validProv);
  });

  it('rejects invalid provenance origin', () => {
    assert.throws(() => validateProvenance({ origin: 'invalid', confidence: 0.5 }), DomainValidationError);
  });

  it('rejects out-of-range confidence', () => {
    assert.throws(() => validateProvenance({ origin: 'user-stated', confidence: 1.5 }), DomainValidationError);
  });

  it('accepts valid actor', () => {
    validateActor({ id: 'a1', name: 'Admin', provenance: validProv });
  });

  it('rejects actor without name', () => {
    assert.throws(() => validateActor({ id: 'a1', provenance: validProv }), DomainValidationError);
  });

  it('accepts valid stakeholder', () => {
    validateStakeholder({ id: 's1', name: 'Team', provenance: validProv });
  });

  it('accepts valid business rule', () => {
    validateBusinessRule({ id: 'b1', description: 'Rule text', provenance: validProv });
  });

  it('accepts valid constraint', () => {
    validateConstraint({ id: 'c1', description: 'Must use X', constraintType: 'technology', provenance: validProv });
  });

  it('rejects invalid constraint type', () => {
    assert.throws(() => validateConstraint({ id: 'c1', description: 'X', constraintType: 'unknown', provenance: validProv }), DomainValidationError);
  });

  it('accepts valid entity', () => {
    validateEntity({ id: 'e1', name: 'Order', provenance: validProv });
  });

  it('accepts valid risk', () => {
    validateRisk({ id: 'r1', description: 'Risk text', severity: 'high', provenance: validProv });
  });

  it('rejects invalid risk severity', () => {
    assert.throws(() => validateRisk({ id: 'r1', description: 'Risk', severity: 'unknown', provenance: validProv }), DomainValidationError);
  });

  it('accepts valid requirement', () => {
    validateRequirement({ id: 'r1', type: 'functional', status: 'accepted', description: 'Req', modality: 'must', actorIds: [], entityIds: [], provenance: validProv });
  });

  it('rejects requirement with missing type', () => {
    assert.throws(() => validateRequirement({ id: 'r1', status: 'accepted', description: 'Req', modality: 'must', actorIds: [], entityIds: [], provenance: validProv }), DomainValidationError);
  });

  it('accepts valid clarification question', () => {
    validateClarificationQuestion({ id: 'q1', question: 'What?', section: 'goal', required: true, provenance: validProv });
  });

  it('rejects question without required boolean', () => {
    assert.throws(() => validateClarificationQuestion({ id: 'q1', question: 'What?', section: 'goal', required: 'yes', provenance: validProv }), DomainValidationError);
  });

  it('accepts valid full domain analysis', () => {
    const analysis = {
      metadata: { schemaVersion: 1, analysisId: 'test-1', source: 'deterministic', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' },
      actors: [{ id: 'a1', name: 'User', provenance: validProv }],
      stakeholders: [{ id: 's1', name: 'Team', provenance: validProv }],
      requirements: [{ id: 'r1', type: 'functional', status: 'proposed', description: 'Req', modality: 'must', actorIds: [], entityIds: [], provenance: validProv }],
      businessRules: [{ id: 'b1', description: 'Rule', provenance: validProv }],
      constraints: [{ id: 'c1', description: 'C', constraintType: 'technology', provenance: validProv }],
      entities: [{ id: 'e1', name: 'E', provenance: validProv }],
      boundedContexts: [{ id: 'bc1', name: 'BC', provenance: validProv }],
      domainEvents: [{ id: 'd1', name: 'DE', provenance: validProv }],
      risks: [{ id: 'x1', description: 'R', severity: 'low', provenance: validProv }],
      clarificationQuestions: [{ id: 'q1', question: 'Q', section: 's', required: false, provenance: validProv }],
    };
    validateDomainAnalysis(analysis);
  });

  it('rejects analysis with invalid schema version', () => {
    assert.throws(() => validateDomainAnalysis({ metadata: { schemaVersion: 2, analysisId: 'x' }, actors: [], stakeholders: [], requirements: [], businessRules: [], constraints: [], entities: [], boundedContexts: [], domainEvents: [], risks: [], clarificationQuestions: [] }), DomainValidationError);
  });
});
