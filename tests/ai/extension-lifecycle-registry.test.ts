import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  canTransitionExtensionStatus,
  createExtensionLifecycleTransition,
  createExtensionRegistry,
  registryEntryFromManifest,
  validateExtensionLifecycleTransition,
} from '../../src/ai/extensions/index.js';
import { sampleExtensionManifest } from './extension-test-helpers.js';

describe('extension lifecycle and registry', () => {
  it('validates deterministic lifecycle transitions', () => {
    assert.equal(canTransitionExtensionStatus('declared', 'validated'), true);
    assert.equal(canTransitionExtensionStatus('registered', 'enabled'), true);
    assert.equal(canTransitionExtensionStatus('rejected', 'enabled'), false);
    const invalid = validateExtensionLifecycleTransition(createExtensionLifecycleTransition({
      extensionId: 'extension.orivox.architecture-linter',
      from: 'rejected',
      to: 'enabled',
      safeSummary: 'Forbidden transition.',
      metadata: Object.freeze({}),
    }));
    assert.equal(invalid.valid, false);
  });

  it('creates stable registry entries without executable data', () => {
    const entry = registryEntryFromManifest(sampleExtensionManifest());
    const registry = createExtensionRegistry(Object.freeze([entry]));
    assert.equal(registry.entries[0]?.extensionId, 'extension.orivox.architecture-linter');
    assert.equal(registry.entries[0]?.hooks[0], 'architecture.annotation.requested');
    assert.doesNotThrow(() => JSON.stringify(registry));
  });
});
