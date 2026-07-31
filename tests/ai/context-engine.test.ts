import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  AiContextError,
  buildAiContext,
  createAiContextBuilder,
  estimateTokens,
  trimAiContext,
} from '../../src/ai/index.js';
import { runRequirementsPipeline } from '../../src/core/requirements/pipeline.js';
import type { PipelineResult } from '../../src/core/requirements/pipeline.types.js';
import type {
  AnalysisItem,
  RequirementItem,
} from '../../src/core/requirements/requirements.types.js';

const COMPLETE_INPUT = [
  'Goal: Build an order management system.',
  'Problem Statement: Customers cannot track orders.',
  'Actors: Customer, Admin',
  'Stakeholders: Operations',
  'Functional Requirement: Customer must create orders.',
  'Functional Requirement: Admin must update order status.',
  'Non-functional Requirement: The system should respond within two seconds.',
  'Business Rule: Orders cannot be cancelled after shipment.',
  'Constraint: Use PostgreSQL.',
  'Assumption: Users have verified email addresses.',
  'Entity: Order.',
].join('\n');

const analysis = (): PipelineResult => runRequirementsPipeline(COMPLETE_INPUT);

const item = (id: string, value: string): AnalysisItem => ({
  id,
  value,
  confidence: 0.9,
  provenance: {
    kind: 'USER_EXPLICIT',
    confirmation: 'CONFIRMED',
    evidence: [],
  },
});

const requirement = (id: string, value: string): RequirementItem => ({
  ...item(id, value),
  modality: 'MUST',
  actorRefs: [],
  entityRefs: [],
});

describe('context engine build', () => {
  it('creates an immutable provider-neutral AI context from pipeline results', () => {
    const result = buildAiContext(analysis());

    assert.equal(result.context.schemaVersion, 1);
    assert.equal(result.context.metadata.contextVersion, 1);
    assert.equal(result.context.metadata.counts.actors, 2);
    assert.equal(result.context.deterministic.goal, 'Build an order management system.');
    assert(result.report.includedSections.includes('originalInput'));
    assert(result.report.includedSections.includes('functionalRequirements'));
    assert(Object.isFrozen(result.context));
    assert(Object.isFrozen(result.context.deterministic));
    assert(Object.isFrozen(result.context.sections));
  });

  it('orders sections deterministically by the documented context priority', () => {
    const result = buildAiContext(analysis());
    const sectionNames = result.sections.map((section) => section.name);

    assert.deepEqual(sectionNames.slice(0, 4), [
      'originalInput',
      'goal',
      'functionalRequirements',
      'actors',
    ]);
    assert.equal(sectionNames.indexOf('nonFunctionalRequirements') > 3, true);
    assert.equal(sectionNames.indexOf('metadata') > sectionNames.indexOf('entities'), true);
  });

  it('produces stable output for the same validated analysis', () => {
    const input = analysis();
    const first = buildAiContext(input);
    const second = buildAiContext(input);

    assert.deepEqual(first.context.sections, second.context.sections);
    assert.deepEqual(first.context.metadata, second.context.metadata);
    assert.deepEqual(first.report, second.report);
  });

  it('supports a reusable context builder with override options', () => {
    const builder = createAiContextBuilder({ maximumTokens: 4_096 });
    const result = builder.build(analysis(), { maximumTokens: 8_192 });

    assert(result.context.estimatedTokens <= 8_192);
  });
});

describe('context engine trimming and validation', () => {
  it('excludes optional low-priority sections first under token pressure', () => {
    const large = structuredClone(analysis());
    large.analysis.businessRules = [item('br-large', 'b'.repeat(500))];
    large.analysis.entities = [item('entity-large', 'e'.repeat(500))];
    large.analysis.risks = [item('risk-large', 'r'.repeat(500))];

    const result = buildAiContext(large, { maximumTokens: 180 });

    assert(result.report.includedSections.includes('originalInput'));
    assert(result.report.includedSections.includes('actors'));
    assert(result.report.excludedSections.includes('notes'));
    assert(result.warnings.some((warning) => warning.includes('Full Analysis Notes')));
    assert.equal(result.context.estimatedTokens <= 180, true);
  });

  it('throws when mandatory sections exceed the context budget', () => {
    const large = analysis();
    large.input = 'Goal: ' + 'x'.repeat(2_000);
    large.analysis.originalInput = large.input;

    assert.throws(
      () => buildAiContext(large, { maximumTokens: 20 }),
      (error: unknown) =>
        error instanceof AiContextError && error.code === 'TOKEN_BUDGET_EXCEEDED'
    );
  });

  it('rejects empty context input before building sections', () => {
    const empty = structuredClone(analysis());
    empty.input = '   ';
    empty.analysis.originalInput = '   ';

    assert.throws(
      () => buildAiContext(empty),
      (error: unknown) =>
        error instanceof AiContextError && error.code === 'INVALID_CONTEXT_INPUT'
    );
  });

  it('reports deterministic duplicate entities and requirements', () => {
    const duplicate = structuredClone(analysis());
    duplicate.analysis.entities = [item('entity-1', 'Order'), item('entity-2', ' order ')];
    duplicate.analysis.functionalRequirements = [
      requirement('fr-1', 'Customer must create orders.'),
      requirement('fr-2', 'customer must create orders.'),
    ];

    const result = buildAiContext(duplicate);
    const codes = result.validationReport.issues.map((issue) => issue.code);

    assert(codes.includes('DUPLICATE_ENTITY'));
    assert(codes.includes('DUPLICATE_REQUIREMENT'));
    assert.equal(result.context.validation.summary.warnings >= 2, true);
  });

  it('uses the shared token estimator for section estimates', () => {
    const result = buildAiContext(analysis());
    const goal = result.sections.find((section) => section.name === 'goal');

    assert(goal);
    assert.equal(goal.estimatedTokens, estimateTokens(goal.content));
  });

  it('trims an existing context without mutating the original context', () => {
    const built = buildAiContext(analysis());
    const originalSections = built.context.sections;
    const trimmed = trimAiContext(built.context, { maximumTokens: built.context.estimatedTokens });

    assert.notEqual(trimmed.context, built.context);
    assert.equal(built.context.sections, originalSections);
    assert.deepEqual(trimmed.context.sections, built.context.sections);
  });
});
