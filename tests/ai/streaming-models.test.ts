import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  STREAM_EVENT_TYPES,
  STREAM_STATUSES,
  createStreamEnvelope,
  createStreamMetadata,
  deterministicStreamEventId,
  isStreamMetadata,
} from '../../src/ai/streaming/index.js';

describe('streaming models', () => {
  it('defines stable event types and statuses', () => {
    assert.ok(STREAM_EVENT_TYPES.includes('stream.content_chunk'));
    assert.ok(STREAM_EVENT_TYPES.includes('stream.governance'));
    assert.ok(STREAM_STATUSES.includes('created'));
    assert.ok(STREAM_STATUSES.includes('closed'));
  });

  it('creates readonly deterministic envelopes', () => {
    const envelope = createStreamEnvelope({
      streamId: 'stream-1',
      executionId: 'exec-1',
      sequence: 7,
      eventType: 'stream.progress',
      eventName: 'execution.progress.updated',
      payload: Object.freeze({ progress: 1, safeSummary: 'Done.' }),
    });
    assert.equal(envelope.eventId, deterministicStreamEventId('stream-1', 7));
    assert.equal(envelope.schemaVersion, '1.0');
    assert.ok(Object.isFrozen(envelope));
  });

  it('accepts shallow primitive metadata only', () => {
    assert.ok(isStreamMetadata(createStreamMetadata(Object.freeze({ ok: true, count: 1, label: 'safe', empty: null }))));
    assert.equal(isStreamMetadata(Object.freeze({ nested: Object.freeze({ no: true }) })), false);
    assert.equal(isStreamMetadata(Object.freeze({ list: Object.freeze(['no']) })), false);
  });
});
