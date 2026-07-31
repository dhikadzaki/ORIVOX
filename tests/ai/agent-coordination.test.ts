import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  MULTI_AGENT_SCHEMA_VERSION,
  createAgentCoordinationPolicy,
  createAgentCoordinationService,
  createAgentMetadata,
  deterministicAgentDelegationId,
  validateAgentCoordinationPolicy,
  type AgentContextProjection,
  type AgentIdentity,
  type AgentMessage,
} from '../../src/ai/index.js';

const T0 = '2026-01-01T00:00:00.000Z';
const T1 = '2026-01-01T00:01:00.000Z';
const T2 = '2026-01-01T00:02:00.000Z';

const agent = (overrides: Partial<AgentIdentity> = {}): AgentIdentity => ({
  schemaVersion: MULTI_AGENT_SCHEMA_VERSION,
  agentId: 'agent.coordinator',
  displayName: 'Coordinator',
  role: 'coordinator',
  responsibility: 'Coordinate secure implementation work.',
  permissions: ['filesystem.read.scoped', 'filesystem.write.scoped', 'tool.invoke'],
  scopes: ['workspace'],
  contextRefs: ['ctx.requirements', 'ctx.files'],
  status: 'active',
  metadata: createAgentMetadata({ test: true }),
  ...overrides,
});

const projection = (overrides: Partial<AgentContextProjection> = {}): AgentContextProjection => ({
  safeSummary: 'Use only scoped implementation context.',
  contextRefs: ['ctx.requirements'],
  redactions: ['secrets'],
  metadata: createAgentMetadata(),
  ...overrides,
});

const message = (overrides: Partial<AgentMessage> = {}): AgentMessage => ({
  schemaVersion: MULTI_AGENT_SCHEMA_VERSION,
  messageId: 'agent.message.001',
  type: 'task',
  fromAgentId: 'agent.coordinator',
  toAgentId: 'agent.implementer',
  correlationId: 'agent.delegation.request.001',
  delegationId: deterministicAgentDelegationId('agent.delegation.request.001'),
  payloadSummary: 'Implement the scoped task and report status.',
  contextProjection: projection(),
  tracePath: ['agent.coordinator'],
  requiresAck: true,
  timestamp: T1,
  metadata: createAgentMetadata(),
  ...overrides,
});

const registerPair = () => {
  const service = createAgentCoordinationService(createAgentCoordinationPolicy({ maxDelegationDepth: 3, maxTraceLength: 4 }));
  service.registerAgent(agent(), T0);
  service.registerAgent(agent({
    agentId: 'agent.implementer',
    displayName: 'Implementer',
    role: 'executor',
    responsibility: 'Implement scoped workspace changes.',
    permissions: ['filesystem.read.scoped', 'filesystem.write.scoped', 'tool.invoke'],
    contextRefs: ['ctx.requirements'],
  }), T0);
  return service;
};

describe('Multi-Agent Coordination', () => {
  it('registers distinct agents and rejects duplicate responsibility/profile', () => {
    const policy = createAgentCoordinationPolicy();
    const service = createAgentCoordinationService(policy);
    assert.equal(validateAgentCoordinationPolicy(policy).valid, true);

    const registered = service.registerAgent(agent(), T0);
    assert.equal(registered.ok, true);
    assert.equal(registered.value?.agentId, 'agent.coordinator');

    const duplicateResponsibility = service.registerAgent(agent({ agentId: 'agent.other', displayName: 'Other' }), T0);
    assert.equal(duplicateResponsibility.ok, false);
    assert.equal(duplicateResponsibility.errors.some((error) => error.code === 'AGENT_RESPONSIBILITY_NOT_DISTINCT'), true);
  });

  it('enforces least privilege and context projection during delegation', () => {
    const service = registerPair();

    const delegated = service.proposeDelegation({
      requestId: 'agent.delegation.request.001',
      fromAgentId: 'agent.coordinator',
      toAgentId: 'agent.implementer',
      taskTitle: 'Implement scoped change',
      safeTaskSummary: 'Perform the approved workspace edit.',
      requestedPermissions: ['filesystem.write.scoped'],
      contextProjection: projection(),
      tracePath: ['agent.coordinator'],
      timestamp: T1,
      metadata: createAgentMetadata(),
    });
    assert.equal(delegated.ok, true);
    assert.equal(delegated.value?.delegationId, deterministicAgentDelegationId('agent.delegation.request.001'));
    assert.deepEqual(delegated.value?.grantedPermissions, ['filesystem.write.scoped']);

    const escalation = service.proposeDelegation({
      requestId: 'agent.delegation.escalation',
      fromAgentId: 'agent.implementer',
      toAgentId: 'agent.coordinator',
      taskTitle: 'Read secret',
      safeTaskSummary: 'Attempt to grant missing permission.',
      requestedPermissions: ['secret.read'],
      contextProjection: projection(),
      tracePath: ['agent.implementer'],
      timestamp: T1,
      metadata: createAgentMetadata(),
    });
    assert.equal(escalation.ok, false);
    assert.equal(escalation.errors.some((error) => error.code === 'AGENT_DELEGATION_PERMISSION_ESCALATION'), true);

    const contextEscalation = service.proposeDelegation({
      requestId: 'agent.delegation.context',
      fromAgentId: 'agent.implementer',
      toAgentId: 'agent.coordinator',
      taskTitle: 'Use unavailable context',
      safeTaskSummary: 'Attempt to project unavailable context.',
      requestedPermissions: ['filesystem.read.scoped'],
      contextProjection: projection({ contextRefs: ['ctx.files'] }),
      tracePath: ['agent.implementer'],
      timestamp: T1,
      metadata: createAgentMetadata(),
    });
    assert.equal(contextEscalation.ok, false);
    assert.equal(contextEscalation.errors.some((error) => error.code === 'AGENT_CONTEXT_ESCALATION'), true);
  });

  it('requires delegate acknowledgement and supports completion', () => {
    const service = registerPair();
    const proposed = service.proposeDelegation({
      requestId: 'agent.delegation.request.001',
      fromAgentId: 'agent.coordinator',
      toAgentId: 'agent.implementer',
      taskTitle: 'Implement scoped change',
      safeTaskSummary: 'Perform the approved workspace edit.',
      requestedPermissions: ['filesystem.write.scoped'],
      contextProjection: projection(),
      tracePath: ['agent.coordinator'],
      timestamp: T1,
      metadata: createAgentMetadata(),
    });
    assert(proposed.value);

    const deniedAck = service.acknowledgeDelegation(proposed.value.delegationId, T2, 'agent.coordinator');
    assert.equal(deniedAck.ok, false);
    assert.equal(deniedAck.errors[0]?.code, 'AGENT_DELEGATION_ACK_DENIED');

    const accepted = service.acknowledgeDelegation(proposed.value.delegationId, T2, 'agent.implementer');
    assert.equal(accepted.ok, true);
    assert.equal(accepted.value?.status, 'accepted');

    const completed = service.completeDelegation(proposed.value.delegationId, T2, 'agent.implementer');
    assert.equal(completed.ok, true);
    assert.equal(completed.value?.status, 'completed');
  });

  it('records messages with acknowledgements and anti-cycle traces', () => {
    const service = registerPair();
    const sent = service.sendMessage(message());
    assert.equal(sent.ok, true);
    assert.equal(sent.value?.tracePath.at(-1), 'agent.implementer');

    const wrongAck = service.acknowledgeMessage('agent.message.001', T2, 'agent.coordinator');
    assert.equal(wrongAck.ok, false);
    assert.equal(wrongAck.errors[0]?.code, 'AGENT_MESSAGE_ACK_DENIED');

    const acked = service.acknowledgeMessage('agent.message.001', T2, 'agent.implementer');
    assert.equal(acked.ok, true);
    assert.equal(acked.value?.ackedBy, 'agent.implementer');

    const cycle = service.sendMessage(message({ messageId: 'agent.message.cycle', tracePath: ['agent.coordinator', 'agent.implementer'] }));
    assert.equal(cycle.ok, false);
    assert.equal(cycle.errors.some((error) => error.code === 'AGENT_MESSAGE_CYCLE'), true);
  });

  it('reports health and returns defensive copies', () => {
    const service = registerPair();
    const health = service.reportHealth('agent.implementer', T1);
    assert.equal(health.ok, true);
    assert.equal(health.value?.healthy, true);

    const read = service.getAgent('agent.implementer');
    assert(read);
    (read as { responsibility: string }).responsibility = 'mutated';
    assert.equal(service.getAgent('agent.implementer')?.responsibility, 'Implement scoped workspace changes.');
  });
});
