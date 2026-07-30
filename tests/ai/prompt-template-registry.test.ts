import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  createPromptTemplate,
  createPromptTemplateRegistry,
  PromptError,
  REQUIREMENTS_ENRICHMENT_TEMPLATE,
  type PromptSection,
  type PromptSectionPriority,
  type PromptTemplate,
} from '../../src/ai/prompt/index.js';

const templateWith = (
  id: string,
  overrides: Partial<PromptTemplate> = {}
): PromptTemplate => ({
  ...REQUIREMENTS_ENRICHMENT_TEMPLATE,
  id,
  sections: REQUIREMENTS_ENRICHMENT_TEMPLATE.sections.map((section) => ({
    ...section,
  })),
  ...overrides,
});

describe('prompt template registry', () => {
  it('registers, gets, and lists templates', () => {
    const registry = createPromptTemplateRegistry();
    const template = createPromptTemplate(templateWith('custom-enrichment'));

    registry.register(template);

    assert.equal(registry.get('custom-enrichment')?.id, 'custom-enrichment');
    assert.equal(registry.list().length, 1);
  });

  it('rejects duplicate template ids', () => {
    const registry = createPromptTemplateRegistry();
    registry.register(REQUIREMENTS_ENRICHMENT_TEMPLATE);

    assert.throws(
      () => registry.register(REQUIREMENTS_ENRICHMENT_TEMPLATE),
      (error: unknown) =>
        error instanceof PromptError && error.code === 'DUPLICATE_TEMPLATE_ID'
    );
  });

  it('preserves template immutability from registry get', () => {
    const registry = createPromptTemplateRegistry([REQUIREMENTS_ENRICHMENT_TEMPLATE]);
    const template = registry.get('requirements-enrichment');
    assert(template !== undefined);

    assert.equal(Object.isFrozen(template), true);
    assert.equal(Object.isFrozen(template.sections), true);
    assert.equal(Object.isFrozen(template.outputSchema), true);
    assert.throws(
      () => {
        (template.sections as PromptSection[]).push({
          name: 'Mutated',
          priority: 2,
          required: false,
          content: 'mutated',
        });
      },
      TypeError
    );
  });
});

describe('prompt template validation', () => {
  it('rejects invalid template versions', () => {
    assert.throws(
      () => createPromptTemplate(templateWith('invalid-version', { version: '1' })),
      (error: unknown) =>
        error instanceof PromptError && error.code === 'INVALID_TEMPLATE'
    );
  });

  it('rejects empty system prompts', () => {
    assert.throws(
      () => createPromptTemplate(templateWith('empty-system', { systemPrompt: '  ' })),
      PromptError
    );
  });

  it('rejects duplicate sections', () => {
    const sections = REQUIREMENTS_ENRICHMENT_TEMPLATE.sections.map((section) => ({
      ...section,
    }));
    sections.push({ ...sections[0] });

    assert.throws(
      () => createPromptTemplate(templateWith('duplicate-section', { sections })),
      PromptError
    );
  });

  it('rejects missing required sections', () => {
    const sections = REQUIREMENTS_ENRICHMENT_TEMPLATE.sections.filter(
      (section) => section.name !== 'Actors'
    );

    assert.throws(
      () => createPromptTemplate(templateWith('missing-required', { sections })),
      PromptError
    );
  });

  it('rejects invalid priorities and negative token limits', () => {
    const invalidPriority = REQUIREMENTS_ENRICHMENT_TEMPLATE.sections.map(
      (section, index) =>
        index === 0
          ? { ...section, priority: 3 as PromptSectionPriority }
          : { ...section }
    );
    assert.throws(
      () => createPromptTemplate(templateWith('invalid-priority', { sections: invalidPriority })),
      PromptError
    );

    const negativeTokens = REQUIREMENTS_ENRICHMENT_TEMPLATE.sections.map(
      (section, index) =>
        index === 0 ? { ...section, maxTokens: -1 } : { ...section }
    );
    assert.throws(
      () => createPromptTemplate(templateWith('negative-tokens', { sections: negativeTokens })),
      PromptError
    );
  });
});
