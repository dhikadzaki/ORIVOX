import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  buildPrompt,
  createPromptBuilder,
  createPromptTemplate,
  PromptError,
  type PromptTemplate,
} from '../../src/ai/prompt/index.js';
import { runRequirementsPipeline } from '../../src/core/requirements/pipeline.js';
import type { PipelineResult } from '../../src/core/requirements/pipeline.types.js';

const COMPLETE_INPUT = [
  'Goal: Build an order management system.',
  'Problem Statement: Customers cannot track orders.',
  'Actors: Customer, Admin',
  'Stakeholders: Operations',
  'Functional Requirement: Customer must create orders.',
  'Functional Requirement: Admin must update order status.',
  'Business Rule: Orders cannot be cancelled after shipment.',
  'Constraint: Use PostgreSQL.',
  'Entity: Order.',
].join('\n');

const analysis = (): PipelineResult => runRequirementsPipeline(COMPLETE_INPUT);

const messageContent = (result: ReturnType<typeof buildPrompt>, role: 'system' | 'user'): string =>
  result.messages.find((message) => message.role === role)?.content ?? '';

const trimTemplate = (): PromptTemplate =>
  createPromptTemplate({
    id: 'trim-test',
    version: '1.0.0',
    description: 'Compact template for token trimming tests.',
    systemPrompt: 'System.',
    sections: [
      { name: 'Original User Input', priority: 0, required: true, content: 'tiny' },
      { name: 'Goal', priority: 0, required: true, content: 'tiny' },
      { name: 'Functional Requirements', priority: 0, required: true, content: 'tiny' },
      { name: 'Actors', priority: 0, required: true, content: 'tiny' },
      { name: 'Business Rules', priority: 1, required: false, content: 'b'.repeat(160) },
      { name: 'Metadata', priority: 2, required: false, content: 'm'.repeat(560) },
      { name: 'Notes', priority: 2, required: false, content: 'n'.repeat(560) },
    ],
    outputSchema: { type: 'object' },
    metadata: { test: true },
  });

describe('prompt builder generation', () => {
  it('generates provider-neutral system and user messages', () => {
    const built = buildPrompt(analysis());

    assert.equal(built.messages.length, 2);
    assert.equal(built.messages[0]?.role, 'system');
    assert.equal(built.messages[1]?.role, 'user');
    assert.equal(built.templateId, 'requirements-enrichment');
    assert.equal(built.templateVersion, '1.0.0');
    assert(built.estimatedTokens > 0);
    assert(built.includedSections.includes('Original User Input'));
    assert(built.includedSections.includes('Goal'));
    assert(built.includedSections.includes('Functional Requirements'));
    assert(built.includedSections.includes('Actors'));
  });

  it('orders prompt sections by priority deterministically', () => {
    const built = buildPrompt(analysis());
    const user = messageContent(built, 'user');

    const originalIndex = user.indexOf('## Original User Input');
    const goalIndex = user.indexOf('## Goal');
    const functionalIndex = user.indexOf('## Functional Requirements');
    const actorsIndex = user.indexOf('## Actors');

    assert(originalIndex > -1);
    assert(goalIndex > originalIndex);
    assert(functionalIndex > goalIndex);
    assert(actorsIndex > functionalIndex);
  });

  it('embeds the immutable expected output schema in the system message', () => {
    const built = buildPrompt(analysis());
    const system = messageContent(built, 'system');

    assert.match(system, /Expected JSON output schema/u);
    assert.match(system, /"templateId"/u);
    assert.match(system, /"requirements-enrichment"/u);
    assert.match(system, /"templateVersion"/u);
  });

  it('produces deterministic output for the same analysis', () => {
    const result = analysis();
    const first = buildPrompt(result);
    const second = buildPrompt(result);

    assert.deepEqual(first.messages, second.messages);
    assert.deepEqual(first.includedSections, second.includedSections);
    assert.deepEqual(first.excludedSections, second.excludedSections);
    assert.deepEqual(first.trimReport.sectionAllocations, second.trimReport.sectionAllocations);
  });

  it('supports createPromptBuilder factory options', () => {
    const builder = createPromptBuilder({ reservedOutputTokens: 128 });
    const built = builder.build(analysis());

    assert.equal(built.tokenBudget.reservedOutputTokens, 128);
  });
});

describe('prompt builder token trimming and validation', () => {
  it('excludes the lowest-priority sections first under budget pressure', () => {
    const built = buildPrompt(analysis(), {
      template: trimTemplate(),
      maximumContextTokens: 320,
      reservedOutputTokens: 0,
    });

    assert(built.includedSections.includes('Business Rules'));
    assert(built.includedSections.includes('Metadata'));
    assert(built.excludedSections.includes('Notes'));
    assert.equal(built.trimReport.usedContextTokens <= built.tokenBudget.availableContextTokens, true);
    assert(built.warnings.some((warning) => warning.includes('Notes')));
  });

  it('rejects empty prompt input', () => {
    const empty = structuredClone(analysis());
    empty.input = '   ';
    empty.analysis.originalInput = '   ';

    assert.throws(
      () => buildPrompt(empty),
      (error: unknown) =>
        error instanceof PromptError && error.code === 'INVALID_PROMPT_INPUT'
    );
  });

  it('handles large validated input when required sections fit the budget', () => {
    const large = runRequirementsPipeline(
      `${COMPLETE_INPUT}\nNotes: ${'x'.repeat(20_000)}`
    );
    const built = buildPrompt(large, {
      maximumContextTokens: 16_000,
      reservedOutputTokens: 1024,
    });

    assert(built.estimatedTokens > 5000);
    assert(built.includedSections.includes('Original User Input'));
  });
});
