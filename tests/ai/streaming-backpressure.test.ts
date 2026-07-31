import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createStreamBackpressureSignal, validateStreamBackpressurePolicy } from '../../src/ai/streaming/index.js';

describe('stream backpressure', () => {
  it('validates deterministic watermark policy', () => {
    const errors = validateStreamBackpressurePolicy(Object.freeze({ enabled: true, maxBufferedEvents: 10, highWatermark: 2, lowWatermark: 3, strategy: 'buffer', emitWarningOnBackpressure: true, emitErrorOnOverflow: true }));
    assert.ok(errors.some((error) => error.includes('highWatermark')));
  });

  it('signals delivery pressure without pausing execution', () => {
    const signal = createStreamBackpressureSignal({ streamId: 'stream-1', executionId: 'exec-1', bufferedEvents: 9, policy: Object.freeze({ enabled: true, maxBufferedEvents: 10, highWatermark: 8, lowWatermark: 4, strategy: 'signal_only', emitWarningOnBackpressure: true, emitErrorOnOverflow: true }) });
    assert.equal(signal.active, true);
    assert.equal(signal.safeMessage, 'Backpressure active.');
  });
});
