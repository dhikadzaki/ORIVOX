import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createExtensionQueryApi, createExtensionSdkService } from '../../src/ai/extensions/index.js';
import { sampleExtensionManifest, sampleExtensionResult } from './extension-test-helpers.js';

describe('extension service and query API', () => {
  it('registers, enables, plans, validates results, and records safe audit events', () => {
    const service = createExtensionSdkService();
    const manifest = sampleExtensionManifest();

    assert.equal(service.validateManifest(manifest).ok, true);
    assert.equal(service.registerExtension(manifest).ok, true);
    assert.equal(service.enableExtension(manifest.extensionId).ok, true);

    const context = service.buildContext({
      extensionId: manifest.extensionId,
      hookName: 'architecture.annotation.requested',
      sessionId: 'session.extension.000001',
      safeSessionSummary: 'Safe session summary.',
      metadata: Object.freeze({ source: 'test' }),
    });
    assert.equal(context.ok, true);
    assert.ok(context.value);

    const plan = service.planInvocation(context.value);
    assert.equal(plan.ok, true);
    assert.equal(plan.value?.length, 1);

    const envelope = service.validateResult(manifest.extensionId, 'architecture.annotation.requested', sampleExtensionResult());
    assert.equal(envelope.ok, true);
    assert.equal(envelope.value?.status, 'success');
    assert.equal(service.getAuditEvents().some((event) => event.eventType === 'invocation.completed'), true);

    const query = createExtensionQueryApi(Object.freeze({
      manifests: Object.freeze([manifest]),
      entries: service.listExtensions(),
      auditEvents: service.getAuditEvents(),
      invocationResults: Object.freeze(envelope.value === undefined ? [] : [envelope.value]),
    }));
    assert.equal(query.getExtensionStatus(manifest.extensionId), 'enabled');
    assert.equal(query.getEnabledExtensions().length, 1);
    assert.equal(query.getInvocationResult(envelope.value?.invocationId ?? '').found, true);
  });

  it('keeps query API read-only and does not invoke extensions', () => {
    const manifest = sampleExtensionManifest({ status: 'enabled' });
    const query = createExtensionQueryApi(Object.freeze({
      manifests: Object.freeze([manifest]),
      entries: Object.freeze([]),
      auditEvents: Object.freeze([]),
      invocationResults: Object.freeze([]),
    }));
    assert.deepEqual(query.getWarnings(), []);
    assert.deepEqual(query.getErrors(), []);
    assert.equal(query.getInvocationResult('missing').found, false);
  });
});
