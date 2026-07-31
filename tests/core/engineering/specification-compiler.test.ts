import assert from 'node:assert/strict';
import test from 'node:test';
import { createSpecificationCompiler } from '../../../src/core/engineering/specification/specification-compiler.js';

test('specification compiler - compiles a valid specification', () => {
  const compiler = createSpecificationCompiler();
  const result = compiler.compile({
    name: 'Phase 4.5B Implementation',
    projectId: 'eng-project-1',
    functionalScope: {
      description: 'Implement specification compiler',
      features: ['Compile specs', 'Validate specs'],
      acceptanceCriteria: ['Compiler compiles', 'Validator validates'],
    },
    technicalScope: {
      description: 'TypeScript module',
      components: ['specification-compiler.ts'],
      technologies: ['TypeScript'],
      constraints: ['Must be deterministic'],
    },
  });

  assert.ok(result.ok);
  assert.ok(result.value);
  assert.strictEqual(result.value.name, 'Phase 4.5B Implementation');
  assert.strictEqual(result.value.version, '1.0.0');
  assert.strictEqual(result.value.phase, 'draft');
  assert.ok(result.value.specificationId.startsWith('eng-spec-'));
});

test('specification compiler - rejects empty name', () => {
  const compiler = createSpecificationCompiler();
  const result = compiler.compile({
    name: '',
    projectId: 'proj-1',
    functionalScope: {
      description: 'desc',
      features: [],
      acceptanceCriteria: [],
    },
    technicalScope: {
      description: 'desc',
      components: [],
      technologies: [],
      constraints: [],
    },
  });
  assert.ok(!result.ok);
  assert.strictEqual(result.error?.code, 'ENGINEERING_SPECIFICATION_INVALID');
});

test('specification compiler - rejects missing project', () => {
  const compiler = createSpecificationCompiler();
  const result = compiler.compile({
    name: 'Test',
    projectId: '',
    functionalScope: {
      description: 'desc',
      features: [],
      acceptanceCriteria: [],
    },
    technicalScope: {
      description: 'desc',
      components: [],
      technologies: [],
      constraints: [],
    },
  });
  assert.ok(!result.ok);
});

test('specification compiler - warns on high-risk delete', () => {
  const compiler = createSpecificationCompiler();
  const result = compiler.compile({
    name: 'High Risk',
    projectId: 'proj-1',
    functionalScope: {
      description: 'desc',
      features: [],
      acceptanceCriteria: [],
    },
    technicalScope: {
      description: 'desc',
      components: [],
      technologies: [],
      constraints: [],
    },
    affectedComponents: [{ name: 'core-module', changeType: 'delete', risk: 'high', description: 'Delete core' }],
  });
  assert.ok(result.ok);
  assert.ok(result.warnings.length > 0);
  assert.ok(result.warnings.some(w => w.code === 'HIGH_RISK_DELETE'));
});

test('specification compiler - validate warns on missing criteria', () => {
  const compiler = createSpecificationCompiler();
  const spec = compiler.compile({
    name: 'Test',
    projectId: 'proj-1',
    functionalScope: {
      description: 'desc',
      features: [],
      acceptanceCriteria: [],
    },
    technicalScope: {
      description: 'desc',
      components: [],
      technologies: [],
      constraints: [],
    },
  });
  assert.ok(spec.value);

  const validated = compiler.validate(spec.value);
  assert.ok(validated.ok);
  assert.ok(validated.warnings.some(w => w.code === 'NO_ACCEPTANCE_CRITERIA'));
});

test('specification compiler - detect ambiguity', () => {
  const compiler = createSpecificationCompiler();
  const spec = compiler.compile({
    name: 'Ambiguous',
    projectId: 'proj-1',
    functionalScope: {
      description: 'desc',
      features: ['Feature A', 'etc'],
      acceptanceCriteria: ['should eventually work'],
    },
    technicalScope: {
      description: 'desc',
      components: ['TBD'],
      technologies: [],
      constraints: [],
    },
  });
  assert.ok(spec.value);

  const ambiguous = compiler.detectAmbiguity(spec.value);
  assert.ok(ambiguous.ok);
  assert.ok(ambiguous.value!.length > 0);
});

test('specification compiler - detect contradiction', () => {
  const compiler = createSpecificationCompiler();
  const spec = compiler.compile({
    name: 'Contradictory',
    projectId: 'proj-1',
    functionalScope: {
      description: 'desc',
      features: [],
      acceptanceCriteria: [],
    },
    technicalScope: {
      description: 'desc',
      components: [],
      technologies: [],
      constraints: [],
    },
    apiChanges: [{ endpoint: '/api/v1/users', changeType: 'delete', backwardCompatible: true, description: 'Delete endpoint' }],
    dataChanges: [{ entity: 'User', changeType: 'delete', backwardCompatible: true, description: 'Delete user table' }],
  });

  assert.ok(spec.value);
  const contradictions = compiler.detectContradiction(spec.value);
  assert.ok(contradictions.ok);
  assert.ok(contradictions.value!.length >= 2);
  assert.ok(contradictions.value!.some(f => f.includes('API change contradiction')));
  assert.ok(contradictions.value!.some(f => f.includes('Data change contradiction')));
});

test('specification compiler - accepts all optional fields', () => {
  const compiler = createSpecificationCompiler();
  const result = compiler.compile({
    name: 'Full Spec',
    projectId: 'proj-1',
    functionalScope: { description: 'Full functional scope', features: ['F1'], acceptanceCriteria: ['AC1'] },
    technicalScope: { description: 'Full tech scope', components: ['C1'], technologies: ['TS'], constraints: ['C1'] },
    securityRequirements: [{ control: 'input-validation', description: 'Validate all inputs', severity: 'must', verificationMethod: 'static-analysis' }],
    operationalRequirements: [{ category: 'monitoring', description: 'Add metrics', severity: 'should' }],
    compatibilityRequirements: [{ withVersion: '1.0', description: 'Backward compatible', severity: 'must' }],
    migrationRequirements: [{ description: 'Migrate data', backwardCompatible: true, rollbackStrategy: 'restore backup' }],
    testRequirements: [{ category: 'unit', description: 'Unit tests required', required: true }],
    documentationRequirements: [{ category: 'api', description: 'API docs', audience: 'developer', required: true }],
    acceptanceCriteria: ['AC1', 'AC2'],
    outOfScope: [{ item: 'Dashboard', reason: 'Not in scope' }],
    assumptions: [{ id: 'A1', description: 'Network available', impact: 'Medium' }],
    unresolvedQuestions: [{ id: 'Q1', question: 'Auth strategy?', raisedBy: 'architect', priority: 'high' }],
  });
  assert.ok(result.ok);
  assert.strictEqual(result.value!.securityRequirements.length, 1);
  assert.strictEqual(result.value!.outOfScope.length, 1);
  assert.strictEqual(result.value!.assumptions.length, 1);
  assert.strictEqual(result.value!.unresolvedQuestions.length, 1);
});
