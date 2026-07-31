import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { streamingService } from '../../src/ai/streaming/index.js';
import { sampleControllerInput } from './streaming-test-helpers.js';

describe('streaming service', () => {
  it('validates input, delegates to controller, and validates output', () => {
    const result = streamingService.run(sampleControllerInput());
    assert.equal(result.processed, true);
    assert.equal(result.inputValidation.valid, true);
    assert.equal(result.outputValidation?.valid, true);
    assert.equal(result.controllerResult?.emittedEvents.length, 3);
  });
});
