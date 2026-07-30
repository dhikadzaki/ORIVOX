import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { recoverStream, DEFAULT_STREAM_RECOVERY_POLICY } from '../../src/ai/streaming/index.js';
import { runSampleController } from './streaming-test-helpers.js';

describe('streaming immutability', () => {
  it('freezes emitted and recovered delivery artifacts', () => {
    const result = runSampleController();
    const recovery = recoverStream(result.buffer, Object.freeze({ streamId: result.streamId, executionId: result.executionId, mode: 'replay', metadata: Object.freeze({}) }), DEFAULT_STREAM_RECOVERY_POLICY);
    assert.ok(Object.isFrozen(result.emittedEvents[0]));
    assert.ok(Object.isFrozen(recovery));
    assert.equal(result.emittedEvents[0].eventId, recovery.envelopes[0].eventId);
  });
});
