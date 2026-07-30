import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { canDeliverEnvelope, filterEnvelopeForVisibility, redactStreamEnvelope } from '../../src/ai/streaming/index.js';
import { runSampleController } from './streaming-test-helpers.js';

describe('stream visibility', () => {
  it('does not treat visibility as authorization', () => {
    const event = runSampleController().emittedEvents[0];
    assert.equal(canDeliverEnvelope(event, 'safe_external'), true);
    assert.equal(canDeliverEnvelope(event, 'hidden'), false);
  });

  it('redacts by creating a new envelope', () => {
    const event = runSampleController().emittedEvents[0];
    const redacted = redactStreamEnvelope(event);
    assert.notEqual(redacted, event);
    assert.equal(redacted.visibility, 'redacted');
    assert.equal(event.visibility, 'safe_external');
    assert.equal(filterEnvelopeForVisibility(event, 'hidden'), undefined);
  });
});
