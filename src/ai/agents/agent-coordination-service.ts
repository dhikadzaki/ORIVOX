import {
  MULTI_AGENT_SCHEMA_VERSION,
  createAgentError,
  createAgentMetadata,
  deterministicAgentAuditEventId,
  deterministicAgentDelegationId,
  type AgentAuditEvent,
  type AgentAuditEventType,
  type AgentDelegationRecord,
  type AgentDelegationRequest,
  type AgentError,
  type AgentHealth,
  type AgentIdentity,
  type AgentMessage,
  type AgentResult,
  type AgentStatus,
} from './agent-coordination-models.js';
import { DEFAULT_AGENT_COORDINATION_POLICY, createAgentCoordinationPolicy, type AgentCoordinationPolicy } from './agent-coordination-policy.js';
import {
  isStrictAgentTimestamp,
  validateAgentCoordinationPolicy,
  validateAgentDelegationRecord,
  validateAgentDelegationRequest,
  validateAgentIdentity,
  validateAgentMessage,
} from './agent-coordination-validation.js';

export type AgentCoordinationService = Readonly<{
  registerAgent(identity: AgentIdentity, timestamp: string): AgentResult<AgentIdentity>;
  proposeDelegation(request: AgentDelegationRequest): AgentResult<AgentDelegationRecord>;
  acknowledgeDelegation(delegationId: string, timestamp: string, agentId: string): AgentResult<AgentDelegationRecord>;
  completeDelegation(delegationId: string, timestamp: string, agentId: string): AgentResult<AgentDelegationRecord>;
  sendMessage(message: AgentMessage): AgentResult<AgentMessage>;
  acknowledgeMessage(messageId: string, timestamp: string, agentId: string): AgentResult<AgentMessage>;
  reportHealth(agentId: string, timestamp: string, status?: AgentStatus): AgentResult<AgentHealth>;
  getAgent(agentId: string): AgentIdentity | undefined;
  listAgents(): readonly AgentIdentity[];
  getDelegation(delegationId: string): AgentDelegationRecord | undefined;
  getMessage(messageId: string): AgentMessage | undefined;
  listAuditEvents(subjectId?: string): readonly AgentAuditEvent[];
  clear(timestamp: string): AgentResult;
}>;

const safeTimestamp = (timestamp: string): string =>
  isStrictAgentTimestamp(timestamp) ? timestamp : '1970-01-01T00:00:00.000Z';

const cloneAgent = (agent: AgentIdentity): AgentIdentity => structuredClone(agent) as AgentIdentity;
const cloneDelegation = (delegation: AgentDelegationRecord): AgentDelegationRecord => structuredClone(delegation) as AgentDelegationRecord;
const cloneMessage = (message: AgentMessage): AgentMessage => structuredClone(message) as AgentMessage;
const cloneHealth = (health: AgentHealth): AgentHealth => structuredClone(health) as AgentHealth;

const result = <TValue>(details: Partial<AgentResult<TValue>> = Object.freeze({})): AgentResult<TValue> => Object.freeze({
  ok: details.ok ?? (details.errors === undefined || details.errors.length === 0),
  ...(details.value === undefined ? {} : { value: details.value }),
  values: Object.freeze([...(details.values ?? [])]),
  warnings: Object.freeze([...(details.warnings ?? [])]),
  errors: Object.freeze([...(details.errors ?? [])]),
  auditEvents: Object.freeze([...(details.auditEvents ?? [])]),
  metadata: createAgentMetadata(details.metadata),
});

const includesAll = <TValue extends string>(owner: readonly TValue[], requested: readonly TValue[]): boolean =>
  requested.every((item) => owner.includes(item));

export const createAgentCoordinationService = (
  policy: AgentCoordinationPolicy = DEFAULT_AGENT_COORDINATION_POLICY,
): AgentCoordinationService => {
  const resolvedPolicy = createAgentCoordinationPolicy(policy);
  let agents = Object.freeze([] as AgentIdentity[]);
  let delegations = Object.freeze([] as AgentDelegationRecord[]);
  let messages = Object.freeze([] as AgentMessage[]);
  let auditEvents = Object.freeze([] as AgentAuditEvent[]);

  const appendEvent = (event: AgentAuditEvent): void => {
    auditEvents = Object.freeze([...auditEvents, event].sort((left, right) => left.subjectId.localeCompare(right.subjectId) || left.sequence - right.sequence));
  };

  const eventFor = (subjectId: string, eventType: AgentAuditEventType, timestamp: string, safeSummary: string): AgentAuditEvent => {
    const sequence = auditEvents.filter((event) => event.subjectId === subjectId).length + 1;
    return Object.freeze({
      eventId: deterministicAgentAuditEventId(subjectId, sequence),
      subjectId,
      sequence,
      eventType,
      timestamp: safeTimestamp(timestamp),
      safeSummary,
      metadata: createAgentMetadata(),
    });
  };

  const readAgent = (agentId: string): AgentIdentity | undefined => agents.find((agent) => agent.agentId === agentId);
  const readDelegation = (delegationId: string): AgentDelegationRecord | undefined => delegations.find((delegation) => delegation.delegationId === delegationId);
  const readMessage = (messageId: string): AgentMessage | undefined => messages.find((message) => message.messageId === messageId);
  const replaceDelegation = (delegation: AgentDelegationRecord): void => {
    delegations = Object.freeze([...delegations.filter((item) => item.delegationId !== delegation.delegationId), cloneDelegation(delegation)].sort((left, right) => left.delegationId.localeCompare(right.delegationId)));
  };
  const replaceMessage = (message: AgentMessage): void => {
    messages = Object.freeze([...messages.filter((item) => item.messageId !== message.messageId), cloneMessage(message)].sort((left, right) => left.messageId.localeCompare(right.messageId)));
  };
  const fail = <TValue>(subjectId: string, eventType: AgentAuditEventType, timestamp: string, summary: string, errors: readonly AgentError[]): AgentResult<TValue> => {
    const event = eventFor(subjectId, eventType, timestamp, summary);
    appendEvent(event);
    return result({ ok: false, errors, auditEvents: Object.freeze([event]) });
  };

  const service: AgentCoordinationService = Object.freeze({
    registerAgent: (identity, timestamp): AgentResult<AgentIdentity> => {
      const policyValidation = validateAgentCoordinationPolicy(resolvedPolicy);
      const identityValidation = validateAgentIdentity(identity, resolvedPolicy);
      const errors: AgentError[] = [...policyValidation.errors, ...identityValidation.errors];
      if (!isStrictAgentTimestamp(timestamp)) errors.push(createAgentError('AGENT_TIMESTAMP_INVALID', 'timestamp must be canonical ISO.'));
      if (readAgent(identity.agentId) !== undefined) errors.push(createAgentError('AGENT_DUPLICATE', 'Agent already exists.'));
      if (agents.some((agent) => agent.responsibility.trim().toLowerCase() === identity.responsibility.trim().toLowerCase())) errors.push(createAgentError('AGENT_RESPONSIBILITY_NOT_DISTINCT', 'Agent responsibility must be distinct.'));
      if (agents.some((agent) => agent.role === identity.role && agent.permissions.join('|') === identity.permissions.join('|') && agent.contextRefs.join('|') === identity.contextRefs.join('|'))) errors.push(createAgentError('AGENT_PROFILE_NOT_DISTINCT', 'Agent must have distinct responsibility, permissions, or context.'));
      if (errors.length > 0) return fail(identity.agentId, 'agent.registered', timestamp, 'Agent registration blocked.', errors);
      const agent = Object.freeze({
        ...identity,
        permissions: Object.freeze([...identity.permissions]),
        scopes: Object.freeze([...identity.scopes]),
        contextRefs: Object.freeze([...identity.contextRefs]),
        metadata: createAgentMetadata(identity.metadata),
      });
      agents = Object.freeze([...agents, cloneAgent(agent)].sort((left, right) => left.agentId.localeCompare(right.agentId)));
      const event = eventFor(agent.agentId, 'agent.registered', timestamp, 'Agent registered for coordination.');
      appendEvent(event);
      return result({ value: cloneAgent(agent), values: Object.freeze([cloneAgent(agent)]), auditEvents: Object.freeze([event]) });
    },
    proposeDelegation: (request): AgentResult<AgentDelegationRecord> => {
      const validation = validateAgentDelegationRequest(request, resolvedPolicy);
      const errors: AgentError[] = [...validation.errors];
      const from = readAgent(request.fromAgentId);
      const to = readAgent(request.toAgentId);
      if (from === undefined) errors.push(createAgentError('AGENT_FROM_NOT_FOUND', 'Delegating agent was not found.'));
      if (to === undefined) errors.push(createAgentError('AGENT_TO_NOT_FOUND', 'Delegate agent was not found.'));
      if (request.fromAgentId === request.toAgentId) errors.push(createAgentError('AGENT_DELEGATION_SELF_DENIED', 'Agents cannot delegate to themselves.'));
      if (request.tracePath.includes(request.toAgentId) || new Set(request.tracePath).size !== request.tracePath.length) errors.push(createAgentError('AGENT_DELEGATION_CYCLE', 'Delegation trace would create a cycle.'));
      if (request.tracePath.length + 1 > resolvedPolicy.maxDelegationDepth) errors.push(createAgentError('AGENT_DELEGATION_DEPTH_EXCEEDED', 'Delegation depth exceeds policy.'));
      if (from !== undefined && !includesAll(from.permissions, request.requestedPermissions)) errors.push(createAgentError('AGENT_DELEGATION_PERMISSION_ESCALATION', 'Delegating agent cannot grant permissions it does not have.'));
      if (to !== undefined && !includesAll(to.permissions, request.requestedPermissions)) errors.push(createAgentError('AGENT_DELEGATION_PERMISSION_UNSUPPORTED', 'Delegate agent does not support requested permissions.'));
      if (from !== undefined && !includesAll(from.contextRefs, request.contextProjection.contextRefs)) errors.push(createAgentError('AGENT_CONTEXT_ESCALATION', 'Delegating agent cannot project context it does not have.'));
      if (readDelegation(deterministicAgentDelegationId(request.requestId)) !== undefined) errors.push(createAgentError('AGENT_DELEGATION_DUPLICATE', 'Delegation already exists.'));
      if (errors.length > 0) return fail(request.requestId, 'agent.delegation.blocked', request.timestamp, 'Delegation blocked by coordination policy.', errors);
      const record: AgentDelegationRecord = Object.freeze({
        schemaVersion: MULTI_AGENT_SCHEMA_VERSION,
        delegationId: deterministicAgentDelegationId(request.requestId),
        requestId: request.requestId,
        fromAgentId: request.fromAgentId,
        toAgentId: request.toAgentId,
        status: 'proposed',
        taskTitle: request.taskTitle,
        safeTaskSummary: request.safeTaskSummary,
        grantedPermissions: Object.freeze([...request.requestedPermissions]),
        contextProjection: Object.freeze({ ...request.contextProjection, contextRefs: Object.freeze([...request.contextProjection.contextRefs]), redactions: Object.freeze([...request.contextProjection.redactions]), metadata: createAgentMetadata(request.contextProjection.metadata) }),
        tracePath: Object.freeze([...request.tracePath, request.toAgentId]),
        createdAt: request.timestamp,
        metadata: createAgentMetadata(request.metadata),
      });
      const recordValidation = validateAgentDelegationRecord(record, resolvedPolicy);
      if (!recordValidation.valid) return fail(request.requestId, 'agent.delegation.blocked', request.timestamp, 'Delegation record validation failed.', recordValidation.errors);
      replaceDelegation(record);
      const event = eventFor(record.delegationId, 'agent.delegation.proposed', request.timestamp, 'Delegation proposed under least-privilege policy.');
      appendEvent(event);
      return result({ value: cloneDelegation(record), values: Object.freeze([cloneDelegation(record)]), auditEvents: Object.freeze([event]) });
    },
    acknowledgeDelegation: (delegationId, timestamp, agentId): AgentResult<AgentDelegationRecord> => {
      const current = readDelegation(delegationId);
      const errors: AgentError[] = [];
      if (current === undefined) errors.push(createAgentError('AGENT_DELEGATION_NOT_FOUND', 'Delegation was not found.'));
      if (!isStrictAgentTimestamp(timestamp)) errors.push(createAgentError('AGENT_TIMESTAMP_INVALID', 'timestamp must be canonical ISO.'));
      if (current !== undefined && current.toAgentId !== agentId) errors.push(createAgentError('AGENT_DELEGATION_ACK_DENIED', 'Only delegate agent can acknowledge delegation.'));
      if (current !== undefined && current.status !== 'proposed') errors.push(createAgentError('AGENT_DELEGATION_INVALID_STATE', 'Only proposed delegations can be acknowledged.'));
      if (current === undefined || errors.length > 0) return fail(delegationId, 'agent.delegation.blocked', timestamp, 'Delegation acknowledgement blocked.', errors);
      const accepted = Object.freeze({ ...current, status: 'accepted' as const, acceptedAt: timestamp });
      replaceDelegation(accepted);
      const event = eventFor(delegationId, 'agent.delegation.accepted', timestamp, 'Delegation acknowledged by delegate agent.');
      appendEvent(event);
      return result({ value: cloneDelegation(accepted), values: Object.freeze([cloneDelegation(accepted)]), auditEvents: Object.freeze([event]) });
    },
    completeDelegation: (delegationId, timestamp, agentId): AgentResult<AgentDelegationRecord> => {
      const current = readDelegation(delegationId);
      const errors: AgentError[] = [];
      if (current === undefined) errors.push(createAgentError('AGENT_DELEGATION_NOT_FOUND', 'Delegation was not found.'));
      if (!isStrictAgentTimestamp(timestamp)) errors.push(createAgentError('AGENT_TIMESTAMP_INVALID', 'timestamp must be canonical ISO.'));
      if (current !== undefined && current.toAgentId !== agentId) errors.push(createAgentError('AGENT_DELEGATION_COMPLETE_DENIED', 'Only delegate agent can complete delegation.'));
      if (current !== undefined && current.status !== 'accepted') errors.push(createAgentError('AGENT_DELEGATION_INVALID_STATE', 'Only accepted delegations can be completed.'));
      if (current === undefined || errors.length > 0) return fail(delegationId, 'agent.delegation.blocked', timestamp, 'Delegation completion blocked.', errors);
      const completed = Object.freeze({ ...current, status: 'completed' as const, completedAt: timestamp });
      replaceDelegation(completed);
      const event = eventFor(delegationId, 'agent.delegation.completed', timestamp, 'Delegation completed by delegate agent.');
      appendEvent(event);
      return result({ value: cloneDelegation(completed), values: Object.freeze([cloneDelegation(completed)]), auditEvents: Object.freeze([event]) });
    },
    sendMessage: (message): AgentResult<AgentMessage> => {
      const validation = validateAgentMessage(message, resolvedPolicy);
      const errors: AgentError[] = [...validation.errors];
      if (readAgent(message.fromAgentId) === undefined) errors.push(createAgentError('AGENT_FROM_NOT_FOUND', 'Message sender was not found.'));
      if (readAgent(message.toAgentId) === undefined) errors.push(createAgentError('AGENT_TO_NOT_FOUND', 'Message recipient was not found.'));
      if (message.fromAgentId === message.toAgentId) errors.push(createAgentError('AGENT_MESSAGE_SELF_DENIED', 'Agents cannot message themselves through delegation channel.'));
      if (message.tracePath.includes(message.toAgentId) || new Set(message.tracePath).size !== message.tracePath.length) errors.push(createAgentError('AGENT_MESSAGE_CYCLE', 'Message trace would create a cycle.'));
      if (readMessage(message.messageId) !== undefined) errors.push(createAgentError('AGENT_MESSAGE_DUPLICATE', 'Message already exists.'));
      if (errors.length > 0) return fail(message.messageId, 'agent.message.blocked', message.timestamp, 'Message blocked by coordination policy.', errors);
      const stored = Object.freeze({
        ...message,
        contextProjection: Object.freeze({ ...message.contextProjection, contextRefs: Object.freeze([...message.contextProjection.contextRefs]), redactions: Object.freeze([...message.contextProjection.redactions]), metadata: createAgentMetadata(message.contextProjection.metadata) }),
        tracePath: Object.freeze([...message.tracePath, message.toAgentId]),
        metadata: createAgentMetadata(message.metadata),
      });
      replaceMessage(stored);
      const event = eventFor(message.messageId, 'agent.message.sent', message.timestamp, 'Agent message recorded for delivery.');
      appendEvent(event);
      return result({ value: cloneMessage(stored), values: Object.freeze([cloneMessage(stored)]), auditEvents: Object.freeze([event]) });
    },
    acknowledgeMessage: (messageId, timestamp, agentId): AgentResult<AgentMessage> => {
      const current = readMessage(messageId);
      const errors: AgentError[] = [];
      if (current === undefined) errors.push(createAgentError('AGENT_MESSAGE_NOT_FOUND', 'Message was not found.'));
      if (!isStrictAgentTimestamp(timestamp)) errors.push(createAgentError('AGENT_TIMESTAMP_INVALID', 'timestamp must be canonical ISO.'));
      if (current !== undefined && !current.requiresAck) errors.push(createAgentError('AGENT_MESSAGE_ACK_NOT_REQUIRED', 'Message does not require acknowledgement.'));
      if (current !== undefined && current.toAgentId !== agentId) errors.push(createAgentError('AGENT_MESSAGE_ACK_DENIED', 'Only recipient agent can acknowledge message.'));
      if (current !== undefined && current.ackedAt !== undefined) errors.push(createAgentError('AGENT_MESSAGE_ALREADY_ACKED', 'Message is already acknowledged.'));
      if (current === undefined || errors.length > 0) return fail(messageId, 'agent.message.blocked', timestamp, 'Message acknowledgement blocked.', errors);
      const acknowledged = Object.freeze({ ...current, ackedBy: agentId, ackedAt: timestamp });
      replaceMessage(acknowledged);
      const event = eventFor(messageId, 'agent.message.acknowledged', timestamp, 'Agent message acknowledged by recipient.');
      appendEvent(event);
      return result({ value: cloneMessage(acknowledged), values: Object.freeze([cloneMessage(acknowledged)]), auditEvents: Object.freeze([event]) });
    },
    reportHealth: (agentId, timestamp, status): AgentResult<AgentHealth> => {
      const agent = readAgent(agentId);
      const errors: AgentError[] = [];
      if (agent === undefined) errors.push(createAgentError('AGENT_NOT_FOUND', 'Agent was not found.'));
      if (!isStrictAgentTimestamp(timestamp)) errors.push(createAgentError('AGENT_TIMESTAMP_INVALID', 'timestamp must be canonical ISO.'));
      if (agent === undefined || errors.length > 0) return fail(agentId, 'agent.health.reported', timestamp, 'Agent health report blocked.', errors);
      const resolvedStatus = status ?? agent.status;
      const health: AgentHealth = Object.freeze({
        agentId,
        status: resolvedStatus,
        healthy: resolvedStatus === 'registered' || resolvedStatus === 'active',
        lastSeenAt: timestamp,
        activeDelegations: delegations.filter((delegation) => delegation.toAgentId === agentId && (delegation.status === 'proposed' || delegation.status === 'accepted')).length,
        metadata: createAgentMetadata(),
      });
      const event = eventFor(agentId, 'agent.health.reported', timestamp, 'Agent health reported.');
      appendEvent(event);
      return result({ value: cloneHealth(health), values: Object.freeze([cloneHealth(health)]), auditEvents: Object.freeze([event]) });
    },
    getAgent: (agentId): AgentIdentity | undefined => {
      const agent = readAgent(agentId);
      return agent === undefined ? undefined : cloneAgent(agent);
    },
    listAgents: (): readonly AgentIdentity[] => Object.freeze(agents.map(cloneAgent)),
    getDelegation: (delegationId): AgentDelegationRecord | undefined => {
      const delegation = readDelegation(delegationId);
      return delegation === undefined ? undefined : cloneDelegation(delegation);
    },
    getMessage: (messageId): AgentMessage | undefined => {
      const message = readMessage(messageId);
      return message === undefined ? undefined : cloneMessage(message);
    },
    listAuditEvents: (subjectId): readonly AgentAuditEvent[] => {
      const filtered = subjectId === undefined ? auditEvents : auditEvents.filter((event) => event.subjectId === subjectId);
      return Object.freeze(filtered.map((event) => structuredClone(event) as AgentAuditEvent));
    },
    clear: (timestamp): AgentResult => {
      agents = Object.freeze([] as AgentIdentity[]);
      delegations = Object.freeze([] as AgentDelegationRecord[]);
      messages = Object.freeze([] as AgentMessage[]);
      const event = eventFor('agent.clear', 'agent.state.cleared', timestamp, 'Agent coordination state cleared.');
      appendEvent(event);
      return result({ auditEvents: Object.freeze([event]) });
    },
  });

  return service;
};
