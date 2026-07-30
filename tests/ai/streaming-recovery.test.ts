import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DEFAULT_STREAM_RECOVERY_POLICY, recoverStream } from '../../src/ai/streaming/index.js';
import { runSampleController } from './streaming-test-helpers.js';

describe('stream recovery', () => {
  it('replays retained events while preserving sequence and event IDs', () => {
    const result = runSampleController();
    const recovery = recoverStream(result.buffer, Object.freeze({ streamId: result.streamId, executionId: result.executionId, mode: 'replay', cursor: Object.freeze({ streamId: result.streamId, executionId: result.executionId, afterSequence: 0, deliveryMode: 'replay' }), metadata: Object.freeze({}) }), DEFAULT_STREAM_RECOVERY_POLICY);
    assert.equal(recovery.recovered, true);
    assert.deepEqual(recovery.envelopes.map((event) => event.sequence), [1, 2]);
    assert.deepEqual(recovery.envelopes.map((event) => event.eventId), ['stream.stream-1.1', 'stream.stream-1.2']);
  });

  it('creates snapshot recovery as delivery summary only', () => {
    const result = runSampleController();
    const recovery = recoverStream(result.buffer, Object.freeze({ streamId: result.streamId, executionId: result.executionId, mode: 'snapshot', metadata: Object.freeze({}) }), DEFAULT_STREAM_RECOVERY_POLICY);
    assert.equal(recovery.recovered, true);
    assert.equal(recovery.envelopes[0].deliveryMode, 'snapshot');
  });
});
