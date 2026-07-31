import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { canTransitionStreamStatus, validateStreamLifecycleTransition } from '../../src/ai/streaming/index.js';

describe('stream lifecycle', () => {
  it('allows deterministic lifecycle transitions', () => {
    assert.equal(canTransitionStreamStatus('created', 'open'), true);
    assert.equal(canTransitionStreamStatus('open', 'active'), true);
    assert.equal(canTransitionStreamStatus('active', 'draining'), true);
    assert.equal(canTransitionStreamStatus('draining', 'completed'), true);
    assert.equal(canTransitionStreamStatus('completed', 'closed'), true);
  });

  it('rejects transitions out of closed state', () => {
    const result = validateStreamLifecycleTransition(Object.freeze({
      streamId: 'stream-1',
      executionId: 'exec-1',
      from: 'closed',
      to: 'active',
      eventName: 'stream.activated',
      allowed: true,
      metadata: Object.freeze({}),
    }));
    assert.equal(result.valid, false);
  });
});
