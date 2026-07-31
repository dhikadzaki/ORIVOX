import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  createTokenBudget,
  estimateTokens,
  fitSectionsToTokenBudget,
  PromptError,
  trimTextToTokenBudget,
  type TokenBudgetSection,
} from '../../src/ai/prompt/index.js';

describe('token estimation', () => {
  it('estimates tokens deterministically without tokenizer libraries', () => {
    assert.equal(estimateTokens(''), 0);
    assert.equal(estimateTokens('abcd'), 1);
    assert.equal(estimateTokens('abcde'), 2);
    assert.equal(estimateTokens('abcd'), estimateTokens('abcd'));
  });

  it('trims text to an approximate token budget', () => {
    const trimmed = trimTextToTokenBudget('a'.repeat(100), 10);
    assert(trimmed.length <= 40);
    assert(estimateTokens(trimmed) <= 10);
  });
});

describe('token budgeting', () => {
  it('calculates available context and section allocation', () => {
    const budget = createTokenBudget(10, {
      maximumContextTokens: 100,
      reservedOutputTokens: 20,
    });
    assert.equal(budget.availableContextTokens, 70);

    const result = fitSectionsToTokenBudget(
      [
        { name: 'Required', priority: 0, required: true, content: 'a'.repeat(20) },
        { name: 'Optional', priority: 1, required: false, content: 'b'.repeat(20) },
      ],
      budget
    );

    assert.equal(result.budget.sectionAllocations.Required, 5);
    assert.equal(result.budget.sectionAllocations.Optional, 5);
  });

  it('trims lower-priority sections first', () => {
    const budget = createTokenBudget(10, {
      maximumContextTokens: 90,
      reservedOutputTokens: 10,
    });
    const sections: TokenBudgetSection[] = [
      { name: 'Original User Input', priority: 0, required: true, content: 'r'.repeat(40) },
      { name: 'Business Rules', priority: 1, required: false, content: 'm'.repeat(80) },
      { name: 'Metadata', priority: 2, required: false, content: 'd'.repeat(120) },
      { name: 'Notes', priority: 2, required: false, content: 'n'.repeat(120) },
    ];

    const result = fitSectionsToTokenBudget(sections, budget);
    const included = result.sections
      .filter((section) => section.included)
      .map((section) => section.name);
    const excluded = result.sections
      .filter((section) => !section.included)
      .map((section) => section.name);

    assert.deepEqual(included, ['Original User Input', 'Business Rules', 'Metadata']);
    assert.deepEqual(excluded, ['Notes']);
    assert.equal(result.trimReport.usedContextTokens <= budget.availableContextTokens, true);
  });

  it('trims optional sections by section maxTokens', () => {
    const budget = createTokenBudget(0, {
      maximumContextTokens: 200,
      reservedOutputTokens: 0,
    });
    const result = fitSectionsToTokenBudget(
      [
        { name: 'Original User Input', priority: 0, required: true, content: 'small' },
        {
          name: 'Examples',
          priority: 2,
          required: false,
          content: 'x'.repeat(400),
          maxTokens: 10,
        },
      ],
      budget
    );

    const examples = result.sections.find((section) => section.name === 'Examples');
    assert.equal(examples?.included, true);
    assert.equal(examples?.trimmed, true);
    assert((examples?.retainedTokens ?? 100) <= 10);
    assert.equal(result.trimReport.trimmedSections[0]?.reason, 'section-max-tokens');
  });

  it('throws when required sections cannot fit', () => {
    const budget = createTokenBudget(0, {
      maximumContextTokens: 10,
      reservedOutputTokens: 0,
    });

    assert.throws(
      () =>
        fitSectionsToTokenBudget(
          [
            {
              name: 'Original User Input',
              priority: 0,
              required: true,
              content: 'r'.repeat(80),
            },
          ],
          budget
        ),
      (error: unknown) =>
        error instanceof PromptError && error.code === 'TOKEN_BUDGET_EXCEEDED'
    );
  });

  it('rejects invalid budget limits', () => {
    assert.throws(
      () => createTokenBudget(0, { maximumContextTokens: -1 }),
      PromptError
    );
  });
});
