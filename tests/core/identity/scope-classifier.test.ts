import { describe, it } from 'node:test';
import assert from 'node:assert';

import {
  evaluateScope,
  getDefaultScopeRules,
} from '../../../src/core/identity/index.js';

describe('scope classifier', () => {
  it('classifies software architecture requests as SUPPORTED', () => {
    const result = evaluateScope('Design a scalable queue management system');

    assert.strictEqual(result.classification, 'SUPPORTED');
    assert(result.confidence === 'high' || result.confidence === 'medium');
    assert(result.matchedIndicators.length > 0);
    assert(result.reason.includes('architecture') || result.reason.includes('indicator'));
  });

  it('classifies general entertainment requests as UNSUPPORTED', () => {
    const result = evaluateScope('Write me a romantic poem');

    assert.strictEqual(result.classification, 'UNSUPPORTED');
    assert(result.confidence === 'high' || result.confidence === 'medium');
    assert(result.reason.length > 0);
  });

  it('classifies API architecture requests as SUPPORTED', () => {
    const result = evaluateScope(
      'Create a REST API architecture for inventory management'
    );

    assert.strictEqual(result.classification, 'SUPPORTED');
  });

  it('classifies financial requests as UNSUPPORTED', () => {
    const result = evaluateScope('Tell me which stock to buy');

    assert.strictEqual(result.classification, 'UNSUPPORTED');
  });

  it('classifies ambiguous requests as NEEDS_CLARIFICATION', () => {
    const result = evaluateScope('Help me make a platform');

    assert.strictEqual(result.classification, 'NEEDS_CLARIFICATION');
    assert(result.reason.includes('context') || result.reason.includes('request'));
  });

  it('returns a reason for every classification', () => {
    const supported = evaluateScope('Design a secure architecture for an online banking system');
    const unsupported = evaluateScope('Write a song about the moon');
    const clarification = evaluateScope('Help me make something');

    assert(supported.reason.length > 0);
    assert(unsupported.reason.length > 0);
    assert(clarification.reason.length > 0);
  });

  it('does not require an AI provider', () => {
    const result = evaluateScope('Design a microservices architecture');

    assert.strictEqual(result.classification, 'SUPPORTED');
    assert(result.matchedIndicators.some((i) => i.category === 'supported'));
  });

  it('returns defensive deep copies of the default scope rules', () => {
    const rules = getDefaultScopeRules();
    const expected = structuredClone(rules);

    rules.supported[0].term = 'mutated';
    rules.unsupported.push({ term: 'mutated', weight: -100 });
    rules.supportedThreshold = 100;

    assert.deepStrictEqual(getDefaultScopeRules(), expected);
  });

  it('uses clarificationThreshold as the ambiguous score band', () => {
    const rules = getDefaultScopeRules();
    rules.supported = [{ term: 'architecture', weight: 1 }];
    rules.unsupported = [];
    rules.supportedThreshold = 1;
    rules.unsupportedThreshold = -1;
    rules.clarificationThreshold = 2;

    assert.strictEqual(
      evaluateScope('architecture', rules).classification,
      'NEEDS_CLARIFICATION'
    );

    rules.clarificationThreshold = 0;
    assert.strictEqual(
      evaluateScope('architecture', rules).classification,
      'SUPPORTED'
    );
  });
});
