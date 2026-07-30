import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { STREAM_TRANSPORT_BOUNDARY, type StreamTransportAdapterContract } from '../../src/ai/streaming/index.js';
import { runSampleController } from './streaming-test-helpers.js';

describe('stream transport boundary', () => {
  it('defines adapter contract without runtime transport', () => {
    assert.equal(STREAM_TRANSPORT_BOUNDARY.transportAgnostic, true);
    assert.equal(STREAM_TRANSPORT_BOUNDARY.implementsWebSocket, false);
    assert.equal(STREAM_TRANSPORT_BOUNDARY.implementsSse, false);
    assert.equal(STREAM_TRANSPORT_BOUNDARY.implementsHttp, false);
  });

  it('allows contract-only adapters to report delivery', async () => {
    const result = runSampleController();
    const adapter: StreamTransportAdapterContract = Object.freeze({
      adapterId: 'contract-test',
      kind: 'contract_only',
      deliver: (request) => Object.freeze({ adapterId: request.adapterId, accepted: request.envelopes.length, delivered: request.envelopes.length, rejected: 0, warnings: Object.freeze([]), errors: Object.freeze([]) }),
    });
    const delivery = await adapter.deliver(Object.freeze({ adapterId: adapter.adapterId, streamId: result.streamId, executionId: result.executionId, deliveryMode: 'live', consumerVisibility: 'safe_external', envelopes: result.emittedEvents }));
    assert.equal(delivery.delivered, result.emittedEvents.length);
  });
});
