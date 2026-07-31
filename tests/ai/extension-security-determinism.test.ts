import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  buildExtensionContext,
  createExtensionSdkService,
  validateExtensionManifest,
  validateExtensionSecurity,
  validateExtensionSerialization,
} from '../../src/ai/extensions/index.js';
import { sampleExtensionManifest } from './extension-test-helpers.js';

describe('extension security determinism immutability serialization', () => {
  it('rejects unsafe data and unsupported serialized values', () => {
    assert.equal(validateExtensionSecurity(Object.freeze({ rawPrompt: 'safe-looking text' })).valid, false);
    assert.equal(validateExtensionSecurity(Object.freeze({ safeSummary: 'Bearer abc123' })).valid, false);
    assert.equal(validateExtensionSerialization(Object.freeze({ error: new Error('stack') })).valid, false);
    assert.equal(validateExtensionSerialization(Object.freeze({ safeSummary: 'Safe.', count: 1 })).valid, true);
  });

  it('produces deterministic plans and immutable sanitized contexts', () => {
    const manifest = sampleExtensionManifest({ status: 'enabled' });
    const serviceA = createExtensionSdkService(Object.freeze([manifest]));
    const serviceB = createExtensionSdkService(Object.freeze([manifest]));
    const context = buildExtensionContext({ extensionId: manifest.extensionId, hookName: 'architecture.annotation.requested', safeSessionSummary: 'Safe.' }).context;
    const planA = serviceA.planInvocation(context).value;
    const planB = serviceB.planInvocation(context).value;
    assert.deepEqual(planA, planB);
    assert.ok(Object.isFrozen(context));
    assert.ok(Object.isFrozen(context.metadata));
  });

  it('validates manifests without mutating source input', () => {
    const manifest = sampleExtensionManifest();
    const before = JSON.stringify(manifest);
    assert.equal(validateExtensionManifest(manifest).valid, true);
    assert.equal(JSON.stringify(manifest), before);
  });
});
