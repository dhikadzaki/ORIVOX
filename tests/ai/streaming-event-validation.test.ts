import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createStreamEnvelope, createValidatedStreamEvent, validateStreamEvent } from '../../src/ai/streaming/index.js';

describe('stream event validation', () => {
  it('validates required envelope fields', () => {
    const event = createValidatedStreamEvent({
      streamId: 'stream-1',
      executionId: 'exec-1',
      sequence: 0,
      eventType: 'stream.progress',
      eventName: 'execution.progress.updated',
      payload: Object.freeze({ progress: 0.5, safeSummary: 'Half done.' }),
    });
    assert.equal(validateStreamEvent(event).valid, true);
  });

  it('rejects forbidden fields', () => {
    const event = createStreamEnvelope({
      streamId: 'stream-1',
      executionId: 'exec-1',
      sequence: 0,
      eventType: 'stream.progress',
      eventName: 'execution.progress.updated',
      payload: Object.freeze({ progress: 0.5, rawPrompt: 'unsafe' }),
    });
    assert.equal(validateStreamEvent(event).valid, false);
  });
});
