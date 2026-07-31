import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { STREAM_TRANSPORT_BOUNDARY, streamingService } from '../../src/ai/streaming/index.js';
import { governanceMapping, sampleControllerInput } from './streaming-test-helpers.js';

describe('streaming architecture boundary', () => {
  it('does not implement transport runtime, auth, or authorization', () => {
    assert.equal(STREAM_TRANSPORT_BOUNDARY.implementsWebSocket, false);
    assert.equal(STREAM_TRANSPORT_BOUNDARY.implementsSse, false);
    assert.equal(STREAM_TRANSPORT_BOUNDARY.implementsHttp, false);
    assert.equal(STREAM_TRANSPORT_BOUNDARY.implementsAuthentication, false);
    assert.equal(STREAM_TRANSPORT_BOUNDARY.implementsAuthorization, false);
  });

  it('does not control execution because of governance block labels', () => {
    const result = streamingService.run(sampleControllerInput({ sourceMappings: Object.freeze([governanceMapping()]) }));
    assert.equal(result.processed, true);
    assert.equal(result.controllerResult?.status, 'created');
  });
});
