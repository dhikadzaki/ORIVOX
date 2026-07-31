import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { validateStreamingSecurity } from '../../src/ai/streaming/index.js';

describe('streaming security', () => {
  it('rejects sensitive keys and values', () => {
    const result = validateStreamingSecurity(Object.freeze({ authorization: 'Bearer abc123', safeSummary: 'ok' }));
    assert.equal(result.valid, false);
  });

  it('accepts safe summary objects', () => {
    const result = validateStreamingSecurity(Object.freeze({ safeSummary: 'Governance decision available.', decision: 'block' }));
    assert.equal(result.valid, true);
  });
});
