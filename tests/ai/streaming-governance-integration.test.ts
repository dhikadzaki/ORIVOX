import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DEFAULT_STREAM_GOVERNANCE_INTEGRATION_POLICY } from '../../src/ai/streaming/index.js';
import { governanceMapping, runSampleController } from './streaming-test-helpers.js';

describe('stream governance integration', () => {
  it('treats governance block as informational only', () => {
    const result = runSampleController({ sourceMappings: Object.freeze([governanceMapping()]) });
    const payload = result.emittedEvents[0].payload;
    assert.equal(DEFAULT_STREAM_GOVERNANCE_INTEGRATION_POLICY.treatBlockAsInformationalOnly, true);
    assert.equal(result.status, 'created');
    assert.equal(typeof payload === 'object' && payload !== null && 'informationalOnly' in payload, true);
  });
});
