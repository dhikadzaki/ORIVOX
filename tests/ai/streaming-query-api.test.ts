import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createStreamingQueryApi } from '../../src/ai/streaming/index.js';
import { governanceMapping, metricsMapping, reportMapping, runSampleController } from './streaming-test-helpers.js';

describe('streaming query API', () => {
  it('provides read-only query access without recomputation', () => {
    const result = runSampleController({ sourceMappings: Object.freeze([governanceMapping(), metricsMapping(), reportMapping()]) });
    const query = createStreamingQueryApi(result);
    assert.equal(query.getStatus(), 'created');
    assert.equal(query.getLastSequence(), 2);
    assert.equal(query.getGovernanceEvents().length, 1);
    assert.equal(query.getMetricsEvents().length, 1);
    assert.equal(query.getReportEvents().length, 1);
    assert.ok(Object.isFrozen(query.getEmittedEvents()));
  });
});
