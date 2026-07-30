import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  CAPABILITY_SCHEMA_VERSION,
  DEFAULT_CAPABILITY_POLICY,
  createCapabilityPermissionEngine,
  createCapabilityPolicy,
  createCapabilityRequest,
} from '../../src/ai/capabilities/index.js';

const requestedAt = '2026-01-01T00:00:00.000Z';

describe('capability permission engine', () => {
  it('allows explicitly granted safe capabilities and records deterministic audit', () => {
    const engine = createCapabilityPermissionEngine();
    const decision = engine.authorize(createCapabilityRequest({
      requestId: 'capability.request.safe.1',
      subjectId: 'agent.architect',
      capabilityId: 'capability.knowledge.read.safe',
      requestedPermissions: Object.freeze(['knowledge.read.safe']),
      scope: 'project',
      intent: 'Read safe knowledge references for an architecture answer.',
      resourceRefs: Object.freeze(['knowledge.package.default']),
      requestedAt,
    }));

    assert.equal(decision.decision, 'allow');
    assert.equal(decision.allowed, true);
    assert.equal(decision.requiresReview, false);
    assert.deepEqual(decision.grantedPermissions, Object.freeze(['knowledge.read.safe']));
    assert.equal(decision.auditEvent.eventId, 'capability.audit.capability.request.safe.1.000001');
  });

  it('denies unknown and ungranted capabilities by default', () => {
    const engine = createCapabilityPermissionEngine();
    const unknown = engine.authorize(createCapabilityRequest({
      requestId: 'capability.request.unknown.1',
      subjectId: 'agent.architect',
      capabilityId: 'capability.unknown',
      requestedPermissions: Object.freeze(['tool.invoke']),
      scope: 'workspace',
      intent: 'Try an unknown tool capability.',
      resourceRefs: Object.freeze([]),
      requestedAt,
    }));
    const ungranted = engine.authorize(createCapabilityRequest({
      requestId: 'capability.request.workspace.1',
      subjectId: 'agent.architect',
      capabilityId: 'capability.workspace.read',
      requestedPermissions: Object.freeze(['filesystem.read.scoped', 'tool.invoke']),
      scope: 'workspace',
      intent: 'Read scoped workspace data.',
      resourceRefs: Object.freeze(['workspace://src']),
      requestedAt,
    }));

    assert.equal(unknown.decision, 'deny');
    assert.ok(unknown.errors.some((error) => error.code === 'CAPABILITY_UNKNOWN'));
    assert.equal(ungranted.decision, 'deny');
    assert.ok(ungranted.errors.some((error) => error.code === 'CAPABILITY_NOT_GRANTED'));
  });

  it('requires review for granted medium-risk capabilities until policy raises automatic risk', () => {
    const workspaceReadGrant = Object.freeze({
      grantId: 'capability.grant.workspace.read.scoped',
      capabilityId: 'capability.workspace.read',
      permissions: Object.freeze(['filesystem.read.scoped', 'tool.invoke'] as const),
      scopes: Object.freeze(['workspace'] as const),
      maxRiskLevel: 'medium' as const,
      requiresApproval: false,
      limits: Object.freeze({ maxOutputBytes: 4096 }),
      metadata: Object.freeze({}),
    });
    const request = createCapabilityRequest({
      requestId: 'capability.request.workspace.2',
      subjectId: 'agent.architect',
      capabilityId: 'capability.workspace.read',
      requestedPermissions: Object.freeze(['filesystem.read.scoped', 'tool.invoke']),
      scope: 'workspace',
      intent: 'Read scoped workspace files through a selected adapter.',
      resourceRefs: Object.freeze(['workspace://src/ai']),
      requestedAt,
    });
    const reviewPolicy = createCapabilityPolicy({ grants: Object.freeze([...DEFAULT_CAPABILITY_POLICY.grants, workspaceReadGrant]) });
    const allowPolicy = createCapabilityPolicy({ maximumAutomaticRisk: 'medium', grants: Object.freeze([...DEFAULT_CAPABILITY_POLICY.grants, workspaceReadGrant]) });

    assert.equal(createCapabilityPermissionEngine({ policy: reviewPolicy }).authorize(request).decision, 'review_required');
    assert.equal(createCapabilityPermissionEngine({ policy: allowPolicy }).authorize(request).decision, 'allow');
  });

  it('keeps critical shell execution denied by default even when the contract exists', () => {
    const engine = createCapabilityPermissionEngine();
    const decision = engine.authorize(createCapabilityRequest({
      requestId: 'capability.request.shell.1',
      subjectId: 'agent.architect',
      capabilityId: 'capability.shell.execute',
      requestedPermissions: Object.freeze(['shell.execute', 'tool.invoke']),
      scope: 'workspace',
      intent: 'Run a command.',
      resourceRefs: Object.freeze(['workspace://.']),
      requestedAt,
      metadata: Object.freeze({ schema: CAPABILITY_SCHEMA_VERSION }),
    }));

    assert.equal(decision.decision, 'deny');
    assert.deepEqual(decision.deniedPermissions, Object.freeze(['shell.execute']));
    assert.ok(decision.errors.some((error) => error.code === 'CAPABILITY_PERMISSION_FORBIDDEN'));
  });
});
