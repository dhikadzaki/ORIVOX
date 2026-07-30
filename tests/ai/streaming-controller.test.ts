import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createStreamController, type StreamSourceMapping } from '../../src/ai/streaming/index.js';
import { runSampleController } from './streaming-test-helpers.js';

describe('stream controller', () => {
  it('creates ordered deterministic envelopes', () => {
    const result = runSampleController();
    assert.equal(result.emittedEvents.length, 3);
    assert.deepEqual(result.emittedEvents.map((event) => event.sequence), [0, 1, 2]);
    assert.deepEqual(result.emittedEvents.map((event) => event.eventId), ['stream.stream-1.0', 'stream.stream-1.1', 'stream.stream-1.2']);
  });

  it('returns immutable controller result state', () => {
    const result = runSampleController();
    assert.ok(Object.isFrozen(result));
    assert.ok(Object.isFrozen(result.state));
    assert.equal(result.status, 'completed');
  });

  it('records safe errors for unsafe source mappings without throwing', () => {
    const unsafeMapping: StreamSourceMapping = Object.freeze({
      sourceType: 'test',
      eventType: 'stream.observation',
      eventName: 'observation.timeline.updated',
      payload: Object.freeze({ rawPrompt: 'unsafe prompt' }),
      visibility: 'safe_external',
      metadata: Object.freeze({}),
      required: true,
    });
    const result = createStreamController().process(Object.freeze({
      streamId: 'stream-unsafe',
      executionId: 'exec-unsafe',
      sourceMappings: Object.freeze([unsafeMapping]),
    }));
    assert.equal(result.emittedEvents.length, 0);
    assert.ok(result.errors.some((error) => error.code === 'STREAM_SECURITY_UNSAFE_KEY'));
    assert.ok(result.warnings.some((warning) => warning.code === 'STREAM_REQUIRED_EVENT_INVALID'));
  });
});
