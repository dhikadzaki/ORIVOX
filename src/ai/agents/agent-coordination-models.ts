import type { CapabilityPermission, CapabilityScope } from '../capabilities/index.js';

export const MULTI_AGENT_SCHEMA_VERSION = '1.0';

export type AgentRole = 'coordinator' | 'specialist' | 'reviewer' | 'executor' | 'observer';
export type AgentStatus = 'registered' | 'active' | 'paused' | 'unhealthy' | 'retired';
export type DelegationStatus = 'proposed' | 'accepted' | 'rejected' | 'completed' | 'cancelled';
export type AgentMessageType = 'task' | 'ack' | 'status' | 'result' | 'error';

export const AGENT_ROLES = Object.freeze([
  'coordinator',
  'specialist',
  'reviewer',
  'executor',
  'observer',
] as const satisfies readonly AgentRole[]);

export const AGENT_STATUSES = Object.freeze([
  'registered',
  'active',
  'paused',
  'unhealthy',
  'retired',
] as const satisfies readonly AgentStatus[]);

export const DELEGATION_STATUSES = Object.freeze([
  'proposed',
  'accepted',
  'rejected',
  'completed',
  'cancelled',
] as const satisfies readonly DelegationStatus[]);

export const AGENT_MESSAGE_TYPES = Object.freeze([
  'task',
  'ack',
  'status',
  'result',
  'error',
] as const satisfies readonly AgentMessageType[]);

export const isAgentRole = (value: unknown): value is AgentRole =>
  typeof value === 'string' && AGENT_ROLES.includes(value as AgentRole);

export const isAgentStatus = (value: unknown): value is AgentStatus =>
  typeof value === 'string' && AGENT_STATUSES.includes(value as AgentStatus);

export const isDelegationStatus = (value: unknown): value is DelegationStatus =>
  typeof value === 'string' && DELEGATION_STATUSES.includes(value as DelegationStatus);

export const isAgentMessageType = (value: unknown): value is AgentMessageType =>
  typeof value === 'string' && AGENT_MESSAGE_TYPES.includes(value as AgentMessageType);

export type AgentMetadataValue = string | number | boolean | null;
export type AgentMetadata = Readonly<Record<string, AgentMetadataValue>>;

export const createAgentMetadata = (metadata: AgentMetadata = Object.freeze({})): AgentMetadata =>
  Object.freeze({ ...metadata });

export const isAgentMetadata = (value: unknown): value is AgentMetadata => {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  return Object.entries(value as Readonly<Record<string, unknown>>).every(([key, nested]) =>
    key.trim().length > 0 &&
    (nested === null ||
      typeof nested === 'string' ||
      typeof nested === 'boolean' ||
      (typeof nested === 'number' && Number.isFinite(nested))),
  );
};

export type AgentContextProjection = Readonly<{
  safeSummary: string;
  contextRefs: readonly string[];
  redactions: readonly string[];
  metadata: AgentMetadata;
}>;

export type AgentIdentity = Readonly<{
  schemaVersion: typeof MULTI_AGENT_SCHEMA_VERSION;
  agentId: string;
  displayName: string;
  role: AgentRole;
  responsibility: string;
  permissions: readonly CapabilityPermission[];
  scopes: readonly CapabilityScope[];
  contextRefs: readonly string[];
  status: AgentStatus;
  metadata: AgentMetadata;
}>;

export type AgentDelegationRequest = Readonly<{
  requestId: string;
  fromAgentId: string;
  toAgentId: string;
  taskTitle: string;
  safeTaskSummary: string;
  requestedPermissions: readonly CapabilityPermission[];
  contextProjection: AgentContextProjection;
  tracePath: readonly string[];
  timestamp: string;
  metadata: AgentMetadata;
}>;

export type AgentDelegationRecord = Readonly<{
  schemaVersion: typeof MULTI_AGENT_SCHEMA_VERSION;
  delegationId: string;
  requestId: string;
  fromAgentId: string;
  toAgentId: string;
  status: DelegationStatus;
  taskTitle: string;
  safeTaskSummary: string;
  grantedPermissions: readonly CapabilityPermission[];
  contextProjection: AgentContextProjection;
  tracePath: readonly string[];
  createdAt: string;
  acceptedAt?: string;
  completedAt?: string;
  metadata: AgentMetadata;
}>;

export type AgentMessage = Readonly<{
  schemaVersion: typeof MULTI_AGENT_SCHEMA_VERSION;
  messageId: string;
  type: AgentMessageType;
  fromAgentId: string;
  toAgentId: string;
  correlationId: string;
  delegationId?: string;
  payloadSummary: string;
  contextProjection: AgentContextProjection;
  tracePath: readonly string[];
  requiresAck: boolean;
  timestamp: string;
  ackedBy?: string;
  ackedAt?: string;
  metadata: AgentMetadata;
}>;

export type AgentHealth = Readonly<{
  agentId: string;
  status: AgentStatus;
  healthy: boolean;
  lastSeenAt: string;
  activeDelegations: number;
  metadata: AgentMetadata;
}>;

export type AgentError = Readonly<{
  code: string;
  message: string;
  retryable: boolean;
  severity: 'error' | 'critical';
  metadata: AgentMetadata;
}>;

export type AgentWarning = Readonly<{
  code: string;
  message: string;
  severity: 'info' | 'warning';
  metadata: AgentMetadata;
}>;

export type AgentValidationResult = Readonly<{
  valid: boolean;
  warnings: readonly AgentWarning[];
  errors: readonly AgentError[];
}>;

export type AgentAuditEventType =
  | 'agent.registered'
  | 'agent.delegation.proposed'
  | 'agent.delegation.accepted'
  | 'agent.delegation.completed'
  | 'agent.delegation.blocked'
  | 'agent.message.sent'
  | 'agent.message.acknowledged'
  | 'agent.message.blocked'
  | 'agent.health.reported'
  | 'agent.state.cleared';

export type AgentAuditEvent = Readonly<{
  eventId: string;
  subjectId: string;
  sequence: number;
  eventType: AgentAuditEventType;
  timestamp: string;
  safeSummary: string;
  metadata: AgentMetadata;
}>;

export type AgentResult<TValue = AgentIdentity> = Readonly<{
  ok: boolean;
  value?: TValue;
  values: readonly TValue[];
  warnings: readonly AgentWarning[];
  errors: readonly AgentError[];
  auditEvents: readonly AgentAuditEvent[];
  metadata: AgentMetadata;
}>;

export const createAgentError = (
  code: string,
  message: string,
  metadata: AgentMetadata = Object.freeze({}),
  retryable = false,
): AgentError => Object.freeze({
  code,
  message,
  retryable,
  severity: 'error',
  metadata: createAgentMetadata(metadata),
});

export const createAgentWarning = (
  code: string,
  message: string,
  metadata: AgentMetadata = Object.freeze({}),
): AgentWarning => Object.freeze({
  code,
  message,
  severity: 'warning',
  metadata: createAgentMetadata(metadata),
});

const sanitizeSegment = (value: string): string => {
  const normalized = value.trim().toLowerCase().replace(/[^a-z0-9]+/gu, '.').replace(/^\.+|\.+$/gu, '');
  return normalized.length > 0 ? normalized : 'ref';
};

export const deterministicAgentDelegationId = (requestId: string): string =>
  `agent.delegation.${sanitizeSegment(requestId)}`;

export const deterministicAgentAuditEventId = (subjectId: string, sequence: number): string => {
  if (!Number.isInteger(sequence) || sequence < 0) throw new Error('sequence must be a non-negative integer');
  return `agent.audit.${sanitizeSegment(subjectId)}.${sequence.toString().padStart(6, '0')}`;
};
