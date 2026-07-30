import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DEFAULT_STREAM_OBSERVABILITY_INTEGRATION_POLICY } from '../../src/ai/streaming/index.js';
import { diagnosticsMapping, metricsMapping, reportMapping, runSampleController } from './streaming-test-helpers.js';

describe('stream observability integration', () => {
  it('emits safe observability summaries without recomputation', () => {
    const result = runSampleController({ sourceMappings: Object.freeze([metricsMapping(), diagnosticsMapping(), reportMapping()]) });
    assert.equal(DEFAULT_STREAM_OBSERVABILITY_INTEGRATION_POLICY.forbidRawSourceArtifacts, true);
    assert.deepEqual(result.emittedEvents.map((event) => event.eventType), ['stream.metrics', 'stream.diagnostics', 'stream.report']);
  });
});
