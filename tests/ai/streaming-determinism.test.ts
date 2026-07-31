import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { runSampleController } from './streaming-test-helpers.js';

describe('streaming determinism', () => {
  it('produces identical event IDs and ordering for identical input', () => {
    const first = runSampleController();
    const second = runSampleController();
    assert.deepEqual(first.emittedEvents.map((event) => event.eventId), second.emittedEvents.map((event) => event.eventId));
    assert.deepEqual(first.emittedEvents.map((event) => event.sequence), second.emittedEvents.map((event) => event.sequence));
  });
});
