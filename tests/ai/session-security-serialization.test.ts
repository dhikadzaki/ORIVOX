import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { validateSessionOutput, validateSessionSecurity, validateSessionSerialization, validateSessionStateInput } from '../../src/ai/sessions/index.js';
import { sampleSessionState } from './session-test-helpers.js';

describe('session security and serialization', () => {
  it('rejects sensitive keys, sensitive values, and non-plain objects', () => {
    assert.equal(validateSessionSecurity(Object.freeze({ rawPrompt: 'safe-looking text' })).valid, false);
    assert.equal(validateSessionSecurity(Object.freeze({ safeSummary: 'Bearer abc123' })).valid, false);
    assert.equal(validateSessionSecurity(new URL('https://example.test/session')).valid, false);
    assert.equal(validateSessionSecurity(Object.freeze({ safeSummary: 'Safe summary.', decision: 'block' })).valid, true);
  });

  it('rejects unsupported and circular serialized values', () => {
    const circular: Record<string, unknown> = {};
    circular.self = circular;

    assert.equal(validateSessionSerialization(Object.freeze({ error: new Error('stack trace') })).valid, false);
    assert.equal(validateSessionSerialization(circular).valid, false);
    assert.equal(validateSessionSerialization(Object.freeze({ safeSummary: 'Safe.', count: 1 })).valid, true);
  });

  it('validates state input and output as JSON-safe coordination data', () => {
    const validState = sampleSessionState();
    const invalidState = sampleSessionState({
      bindings: Object.freeze([
        Object.freeze({
          bindingId: '',
          sessionId: 'session.other.000001',
          bindingType: 'execution',
          targetId: '',
          status: 'active',
          safeLabel: '',
          metadata: Object.freeze({}),
        }),
      ]),
    });

    assert.equal(validateSessionStateInput(validState).valid, true);
    assert.equal(validateSessionStateInput(invalidState).valid, false);
    assert.equal(validateSessionOutput(Object.freeze({ ok: true, snapshot: validState, metadata: Object.freeze({}) })).valid, true);
  });
});
