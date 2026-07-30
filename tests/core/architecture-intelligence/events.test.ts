import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  ARCHITECTURE_EVENT_TYPES,
  ARCHITECTURE_EVENT_VERSION,
  isArchitectureEventType,
  deterministicArchitectureEventId,
} from '../../../src/core/architecture-intelligence/index.js';

describe('Architecture Intelligence Events', () => {
  it('has a valid event version', () => {
    assert.equal(typeof ARCHITECTURE_EVENT_VERSION, 'string');
  });

  it('contains all required event types', () => {
    assert.ok(ARCHITECTURE_EVENT_TYPES.includes('orivox.architecture.project.created'));
    assert.ok(ARCHITECTURE_EVENT_TYPES.includes('orivox.architecture.artifact.created'));
    assert.ok(ARCHITECTURE_EVENT_TYPES.includes('orivox.architecture.decision.approved'));
    assert.ok(ARCHITECTURE_EVENT_TYPES.includes('orivox.architecture.drift.detected'));
    assert.ok(ARCHITECTURE_EVENT_TYPES.includes('orivox.architecture.error.occurred'));
  });

  it('isArchitectureEventType validates correctly', () => {
    assert.equal(isArchitectureEventType('orivox.architecture.project.created'), true);
    assert.equal(isArchitectureEventType('orivox.architecture.invalid'), false);
  });

  it('deterministicArchitectureEventId generates valid IDs', () => {
    const id = deterministicArchitectureEventId('corr-001', 1);
    assert.ok(id.startsWith('arch.event.'));
    assert.ok(id.endsWith('.000001'));
  });

  it('throws on negative sequence', () => {
    assert.throws(() => deterministicArchitectureEventId('test', -1));
  });
});
