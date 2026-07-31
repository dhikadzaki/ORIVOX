import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { appendStreamBuffer, createStreamBuffer, createValidatedStreamEvent, DEFAULT_STREAM_BUFFER_POLICY, DEFAULT_STREAM_DROP_POLICY } from '../../src/ai/streaming/index.js';

describe('stream buffer', () => {
  it('preserves ordering while buffering events', () => {
    const buffer = createStreamBuffer({ streamId: 'stream-1', executionId: 'exec-1' });
    const event = createValidatedStreamEvent({ streamId: 'stream-1', executionId: 'exec-1', sequence: 0, eventType: 'stream.progress', eventName: 'execution.progress.updated', payload: Object.freeze({ progress: 0, safeSummary: 'Start.' }) });
    const result = appendStreamBuffer(buffer, event, DEFAULT_STREAM_BUFFER_POLICY, DEFAULT_STREAM_DROP_POLICY);
    assert.equal(result.accepted, true);
    assert.deepEqual(result.buffer.events.map((item) => item.sequence), [0]);
  });

  it('records optional drops safely', () => {
    const buffer = createStreamBuffer({ streamId: 'stream-1', executionId: 'exec-1' });
    const event = createValidatedStreamEvent({ streamId: 'stream-1', executionId: 'exec-1', sequence: 0, eventType: 'stream.progress', eventName: 'execution.progress.updated', payload: Object.freeze({ progress: 0, safeSummary: 'Optional progress.' }) });
    const result = appendStreamBuffer(buffer, event, Object.freeze({ ...DEFAULT_STREAM_BUFFER_POLICY, maxBufferedEvents: 0 }), DEFAULT_STREAM_DROP_POLICY);
    assert.equal(result.accepted, false);
    assert.equal(result.dropped?.safeSummary, 'Optional progress.');
  });
});
