import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  createCapabilityRequest,
  createCapabilityToolResultEnvelope,
  validateCapabilityPolicy,
  validateCapabilityRequest,
  validateCapabilitySerialization,
  validateCapabilityToolResultEnvelope,
} from '../../src/ai/capabilities/index.js';

describe('capability validation and tool result trust boundary', () => {
  it('rejects unsafe request data and circular serialized values', () => {
    const unsafe = createCapabilityRequest({
      requestId: 'capability.request.unsafe.1',
      subjectId: 'agent.architect',
      capabilityId: 'capability.knowledge.read.safe',
      requestedPermissions: Object.freeze(['knowledge.read.safe']),
      scope: 'project',
      intent: 'Read safe knowledge.',
      resourceRefs: Object.freeze([]),
      requestedAt: '2026-01-01T00:00:00.000Z',
      metadata: Object.freeze({ rawPrompt: 'do not store this' }),
    });
    const circular: Record<string, unknown> = {};
    circular.self = circular;

    assert.equal(validateCapabilityRequest(unsafe).valid, false);
    assert.equal(validateCapabilitySerialization(circular).valid, false);
  });

  it('requires capability policies to remain deny-by-default', () => {
    const invalidPolicy = Object.freeze({
      schemaVersion: '1.0' as const,
      policyId: 'capability.policy.invalid',
      defaultDecision: 'allow' as 'deny',
      maximumAutomaticRisk: 'low' as const,
      maximumAllowedRisk: 'low' as const,
      forbiddenPermissions: Object.freeze([]),
      grants: Object.freeze([]),
      metadata: Object.freeze({}),
    });

    assert.equal(validateCapabilityPolicy(invalidPolicy).valid, false);
  });

  it('creates structured tool result envelopes as untrusted output', () => {
    const envelope = createCapabilityToolResultEnvelope({
      resultId: 'capability.result.1',
      requestId: 'capability.request.safe.1',
      capabilityId: 'capability.knowledge.read.safe',
      adapterId: 'adapter.knowledge.safe',
      status: 'succeeded',
      output: Object.freeze({ safeSummary: 'Architecture knowledge reference.' }),
      safeSummary: 'Returned safe knowledge reference.',
    });

    assert.equal(envelope.outputTrust, 'untrusted');
    assert.equal(validateCapabilityToolResultEnvelope(envelope).valid, true);
  });

  it('rejects trusted or sensitive tool result envelopes', () => {
    const envelope = createCapabilityToolResultEnvelope({
      resultId: 'capability.result.unsafe.1',
      requestId: 'capability.request.safe.1',
      capabilityId: 'capability.knowledge.read.safe',
      adapterId: 'adapter.knowledge.safe',
      status: 'succeeded',
      output: Object.freeze({ authorization: 'Bearer secret-token' }),
      safeSummary: 'Unsafe output.',
    });
    const trusted = Object.freeze({ ...envelope, output: Object.freeze({ safe: true }), outputTrust: 'trusted' as 'untrusted' });

    assert.equal(validateCapabilityToolResultEnvelope(envelope).valid, false);
    assert.equal(validateCapabilityToolResultEnvelope(trusted).valid, false);
  });
});
