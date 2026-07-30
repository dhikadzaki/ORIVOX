import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { validateStreamingSerialization } from '../../src/ai/streaming/index.js';
import { runSampleController } from './streaming-test-helpers.js';

describe('streaming serialization', () => {
  it('accepts JSON-safe controller results', () => {
    const result = validateStreamingSerialization(runSampleController());
    assert.equal(result.valid, true);
  });

  it('rejects circular references and native Error objects', () => {
    const circular: { value?: unknown } = {};
    circular.value = circular;
    assert.equal(validateStreamingSerialization(circular).valid, false);
    assert.equal(validateStreamingSerialization(new Error('unsafe')).valid, false);
  });
});
