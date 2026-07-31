import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  createApprovalWorkflowWaitState,
  createHumanApprovalMetadata,
  createHumanApprovalPolicy,
  createHumanApprovalService,
  deterministicHumanApprovalId,
  fingerprintHumanApprovalAction,
  validateHumanApprovalSerialization,
  type HumanApprovalAction,
  type HumanApprovalRequest,
} from '../../src/ai/governance/index.js';

const T0 = '2026-01-01T00:00:00.000Z';
const T1 = '2026-01-01T00:01:00.000Z';
const T2 = '2026-01-01T00:02:00.000Z';

const action = (overrides: Partial<HumanApprovalAction> = {}): HumanApprovalAction => ({
  actionId: 'action.write.config',
  actionType: 'filesystem.write',
  title: 'Write project configuration',
  safeSummary: 'Update project configuration with approved settings.',
  resourceRefs: ['workspace:/orivox/config.json'],
  preview: '{ "feature": true }',
  riskLevel: 'high',
  requestedBy: 'agent.primary',
  metadata: createHumanApprovalMetadata({ test: true }),
  ...overrides,
});

const request = (overrides: Partial<HumanApprovalRequest> = {}): HumanApprovalRequest => ({
  requestId: 'approval.request.001',
  action: action(),
  timestamp: T0,
  metadata: createHumanApprovalMetadata({ executionId: 'durable.execution.001' }),
  ...overrides,
});

describe('Human Approval and Commit Boundary', () => {
  it('requires human approval, exposes waiting state, and commits only after approval', () => {
    const service = createHumanApprovalService();

    const proposed = service.proposeAction(request());
    assert.equal(proposed.ok, true);
    assert.equal(proposed.value?.status, 'proposed');
    assert.equal(proposed.value?.requiresApproval, true);
    assert.equal(proposed.auditEvents[0]?.eventType, 'human.approval.proposed');

    assert(proposed.value);
    const waitState = createApprovalWorkflowWaitState(proposed.value, 'durable.execution.001');
    assert.equal(waitState.status, 'waiting_for_approval');
    assert.equal(waitState.approvalId, proposed.value.approvalId);

    const blocked = service.evaluateCommit(proposed.value.approvalId, T1, action());
    assert.equal(blocked.allowed, false);
    assert.equal(blocked.requiresApproval, true);
    assert.equal(blocked.auditEvent.eventType, 'human.commit.blocked');

    const approved = service.approveAction(proposed.value.approvalId, T1, 'human.reviewer', action());
    assert.equal(approved.ok, true);
    assert.equal(approved.value?.status, 'approved');
    assert.equal(approved.value?.approvedBy, 'human.reviewer');

    const committed = service.commitApprovedAction(proposed.value.approvalId, T2, action());
    assert.equal(committed.ok, true);
    assert.equal(committed.value?.status, 'committed');
    assert.equal(committed.value?.committedAt, T2);
    assert.deepEqual(
      service.listAuditEvents(proposed.value.approvalId).map((event) => event.eventType),
      ['human.approval.proposed', 'human.commit.blocked', 'human.approval.approved', 'human.commit.allowed', 'human.commit.committed'],
    );
  });

  it('blocks approval and commit when the action fingerprint changes', () => {
    const service = createHumanApprovalService();
    const proposed = service.proposeAction(request({ requestId: 'approval.request.changed' }));
    assert(proposed.value);
    const changedAction = action({ preview: '{ "feature": false }' });

    const approval = service.approveAction(proposed.value.approvalId, T1, 'human.reviewer', changedAction);
    assert.equal(approval.ok, false);
    assert.equal(approval.errors[0]?.code, 'HUMAN_APPROVAL_FINGERPRINT_CHANGED');

    const approved = service.approveAction(proposed.value.approvalId, T1, 'human.reviewer', action());
    assert.equal(approved.ok, true);
    const committed = service.commitApprovedAction(proposed.value.approvalId, T2, changedAction);
    assert.equal(committed.ok, false);
    assert.equal(committed.errors[0]?.code, 'HUMAN_APPROVAL_FINGERPRINT_CHANGED');
    assert.equal(service.getById(proposed.value.approvalId)?.status, 'approved');
  });

  it('expires approvals before approval or commit and blocks reuse', () => {
    const service = createHumanApprovalService(createHumanApprovalPolicy({ approvalExpiresInMs: 1 }));
    const proposed = service.proposeAction(request({ requestId: 'approval.request.expire' }));
    assert(proposed.value);

    const approved = service.approveAction(proposed.value.approvalId, T1, 'human.reviewer', action());
    assert.equal(approved.ok, false);
    assert.equal(approved.errors[0]?.code, 'HUMAN_APPROVAL_EXPIRED');
    assert.equal(service.getById(proposed.value.approvalId)?.status, 'expired');

    const committed = service.commitApprovedAction(proposed.value.approvalId, T2, action());
    assert.equal(committed.ok, false);
    assert.equal(committed.errors[0]?.code, 'HUMAN_APPROVAL_INVALID_STATE');
  });

  it('auto-approves low-risk actions by policy but still allows revocation before commit', () => {
    const service = createHumanApprovalService();
    const lowRisk = action({
      actionId: 'action.provider.call',
      actionType: 'provider.call',
      riskLevel: 'low',
      resourceRefs: ['provider:noop'],
      preview: 'Call configured provider with safe prompt.',
    });
    const proposed = service.proposeAction(request({ requestId: 'approval.request.auto', action: lowRisk }));
    assert.equal(proposed.ok, true);
    assert.equal(proposed.value?.status, 'approved');
    assert.equal(proposed.value?.approvedBy, 'policy:auto');
    assert.equal(proposed.auditEvents.length, 2);

    assert(proposed.value);
    const revoked = service.revokeApproval(proposed.value.approvalId, T1, 'human.reviewer', 'Provider call no longer needed.');
    assert.equal(revoked.ok, true);
    assert.equal(revoked.value?.status, 'revoked');
    const committed = service.commitApprovedAction(proposed.value.approvalId, T2, lowRisk);
    assert.equal(committed.ok, false);
    assert.equal(committed.errors[0]?.code, 'HUMAN_APPROVAL_INVALID_STATE');
  });

  it('rejects unsafe approval serialization and provides stable action fingerprints', () => {
    const unsafe = validateHumanApprovalSerialization({ rawPrompt: 'do not store hidden prompt' });
    assert.equal(unsafe.valid, false);
    assert.equal(unsafe.errors[0]?.code, 'HUMAN_APPROVAL_SECURITY_UNSAFE_KEY');

    const left = fingerprintHumanApprovalAction(action({ resourceRefs: ['b', 'a'] }));
    const right = fingerprintHumanApprovalAction(action({ resourceRefs: ['a', 'b'] }));
    assert.equal(left, right);

    const service = createHumanApprovalService();
    const proposed = service.proposeAction(request({ requestId: 'approval.request.clone' }));
    assert(proposed.value);
    const read = service.getById(deterministicHumanApprovalId('approval.request.clone'));
    assert(read);
    (read as { status: string }).status = 'mutated';
    assert.equal(service.getById(proposed.value.approvalId)?.status, 'proposed');
  });
});
