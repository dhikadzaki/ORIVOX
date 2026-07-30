import {
  MULTI_AGENT_SCHEMA_VERSION,
  createAgentError,
  isAgentMessageType,
  isAgentMetadata,
  isAgentRole,
  isAgentStatus,
  type AgentContextProjection,
  type AgentDelegationRecord,
  type AgentDelegationRequest,
  type AgentError,
  type AgentIdentity,
  type AgentMessage,
  type AgentValidationResult,
} from './agent-coordination-models.js';
import type { AgentCoordinationPolicy } from './agent-coordination-policy.js';
import { isCapabilityPermission, isCapabilityScope } from '../capabilities/index.js';

const ISO_TIMESTAMP_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const CONTROL_CHARACTER_PATTERN = /[\u0000-\u001f\u007f]/u;
const UNSAFE_CONTEXT_PATTERN = /secret|credential|token|password|raw[-_ ]?prompt|system[-_ ]?prompt|chain[-_ ]?of[-_ ]?thought/u;

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0 && !CONTROL_CHARACTER_PATTERN.test(value);

export const isStrictAgentTimestamp = (value: unknown): value is string => {
  if (typeof value !== 'string' || !ISO_TIMESTAMP_PATTERN.test(value)) return false;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) && new Date(parsed).toISOString() === value;
};

const result = (errors: readonly AgentError[] = Object.freeze([])): AgentValidationResult => Object.freeze({
  valid: errors.length === 0,
  warnings: Object.freeze([]),
  errors: Object.freeze([...errors]),
});

const stringError = (errors: AgentError[], field: string, code: string): void => {
  errors.push(createAgentError(code, `${field} must be a non-empty string without control characters.`));
};

const uniqueStrings = (values: readonly string[]): boolean => new Set(values).size === values.length;

const containsUnsafeContextMarker = (value: unknown): boolean => {
  if (typeof value === 'string') return UNSAFE_CONTEXT_PATTERN.test(value.toLowerCase());
  if (Array.isArray(value)) return value.some(containsUnsafeContextMarker);
  if (value !== null && typeof value === 'object') {
    return Object.entries(value as Readonly<Record<string, unknown>>).some(([key, nested]) =>
      UNSAFE_CONTEXT_PATTERN.test(key.toLowerCase()) || containsUnsafeContextMarker(nested),
    );
  }
  return false;
};

export const validateAgentContextProjection = (projection: AgentContextProjection, policy: AgentCoordinationPolicy): AgentValidationResult => {
  const errors: AgentError[] = [];
  if (!isNonEmptyString(projection.safeSummary)) stringError(errors, 'safeSummary', 'AGENT_CONTEXT_SUMMARY_INVALID');
  if (!Array.isArray(projection.contextRefs) || projection.contextRefs.length === 0 || projection.contextRefs.length > policy.maxContextRefs || projection.contextRefs.some((ref) => !isNonEmptyString(ref)) || !uniqueStrings(projection.contextRefs)) errors.push(createAgentError('AGENT_CONTEXT_REFS_INVALID', 'Context refs must be unique non-empty strings within policy limits.'));
  if (!Array.isArray(projection.redactions) || projection.redactions.some((redaction) => !isNonEmptyString(redaction))) errors.push(createAgentError('AGENT_CONTEXT_REDACTIONS_INVALID', 'Context redactions must be strings.'));
  if (!isAgentMetadata(projection.metadata)) errors.push(createAgentError('AGENT_METADATA_INVALID', 'Context projection metadata must be JSON-safe scalar metadata.'));
  if (containsUnsafeContextMarker([projection.safeSummary, projection.contextRefs, projection.metadata])) errors.push(createAgentError('AGENT_CONTEXT_UNSAFE', 'Context projection contains unsafe or secret markers.'));
  return result(errors);
};

export const validateAgentIdentity = (identity: AgentIdentity, policy: AgentCoordinationPolicy): AgentValidationResult => {
  const errors: AgentError[] = [];
  if (identity.schemaVersion !== MULTI_AGENT_SCHEMA_VERSION) errors.push(createAgentError('AGENT_SCHEMA_VERSION_INVALID', 'Unsupported agent schema version.'));
  if (!isNonEmptyString(identity.agentId)) stringError(errors, 'agentId', 'AGENT_ID_INVALID');
  if (!isNonEmptyString(identity.displayName)) stringError(errors, 'displayName', 'AGENT_DISPLAY_NAME_INVALID');
  if (!isAgentRole(identity.role) || !policy.allowedRoles.includes(identity.role)) errors.push(createAgentError('AGENT_ROLE_INVALID', 'Agent role is not allowed.'));
  if (!isNonEmptyString(identity.responsibility)) stringError(errors, 'responsibility', 'AGENT_RESPONSIBILITY_INVALID');
  if (!Array.isArray(identity.permissions) || identity.permissions.length === 0 || identity.permissions.some((permission) => !isCapabilityPermission(permission)) || !uniqueStrings(identity.permissions)) errors.push(createAgentError('AGENT_PERMISSIONS_INVALID', 'Agent permissions must be unique valid capability permissions.'));
  if (!Array.isArray(identity.scopes) || identity.scopes.length === 0 || identity.scopes.some((scope) => !isCapabilityScope(scope)) || !uniqueStrings(identity.scopes)) errors.push(createAgentError('AGENT_SCOPES_INVALID', 'Agent scopes must be unique valid capability scopes.'));
  if (!Array.isArray(identity.contextRefs) || identity.contextRefs.length === 0 || identity.contextRefs.some((ref) => !isNonEmptyString(ref)) || !uniqueStrings(identity.contextRefs)) errors.push(createAgentError('AGENT_CONTEXT_REFS_INVALID', 'Agent context refs must be unique non-empty strings.'));
  if (!isAgentStatus(identity.status)) errors.push(createAgentError('AGENT_STATUS_INVALID', 'Agent status is invalid.'));
  if (!isAgentMetadata(identity.metadata)) errors.push(createAgentError('AGENT_METADATA_INVALID', 'Agent metadata must be JSON-safe scalar metadata.'));
  if (containsUnsafeContextMarker(identity.metadata)) errors.push(createAgentError('AGENT_METADATA_UNSAFE', 'Agent metadata contains unsafe markers.'));
  return result(errors);
};

export const validateAgentDelegationRequest = (request: AgentDelegationRequest, policy: AgentCoordinationPolicy): AgentValidationResult => {
  const errors: AgentError[] = [];
  if (!isNonEmptyString(request.requestId)) stringError(errors, 'requestId', 'AGENT_DELEGATION_REQUEST_ID_INVALID');
  if (!isNonEmptyString(request.fromAgentId)) stringError(errors, 'fromAgentId', 'AGENT_FROM_ID_INVALID');
  if (!isNonEmptyString(request.toAgentId)) stringError(errors, 'toAgentId', 'AGENT_TO_ID_INVALID');
  if (!isNonEmptyString(request.taskTitle)) stringError(errors, 'taskTitle', 'AGENT_TASK_TITLE_INVALID');
  if (!isNonEmptyString(request.safeTaskSummary)) stringError(errors, 'safeTaskSummary', 'AGENT_TASK_SUMMARY_INVALID');
  if (!Array.isArray(request.requestedPermissions) || request.requestedPermissions.length === 0 || request.requestedPermissions.some((permission) => !isCapabilityPermission(permission)) || !uniqueStrings(request.requestedPermissions)) errors.push(createAgentError('AGENT_REQUESTED_PERMISSIONS_INVALID', 'Requested permissions must be unique valid capability permissions.'));
  errors.push(...validateAgentContextProjection(request.contextProjection, policy).errors);
  if (!Array.isArray(request.tracePath) || request.tracePath.some((agentId) => !isNonEmptyString(agentId)) || request.tracePath.length > policy.maxTraceLength) errors.push(createAgentError('AGENT_TRACE_INVALID', 'Trace path is invalid or exceeds policy.'));
  if (!isStrictAgentTimestamp(request.timestamp)) errors.push(createAgentError('AGENT_TIMESTAMP_INVALID', 'timestamp must be a canonical ISO timestamp.'));
  if (!isAgentMetadata(request.metadata)) errors.push(createAgentError('AGENT_METADATA_INVALID', 'Delegation metadata must be JSON-safe scalar metadata.'));
  if (containsUnsafeContextMarker([request.taskTitle, request.safeTaskSummary, request.metadata])) errors.push(createAgentError('AGENT_TASK_UNSAFE', 'Delegation task contains unsafe markers.'));
  return result(errors);
};

export const validateAgentDelegationRecord = (record: AgentDelegationRecord, policy: AgentCoordinationPolicy): AgentValidationResult => {
  const errors = validateAgentDelegationRequest({
    requestId: record.requestId,
    fromAgentId: record.fromAgentId,
    toAgentId: record.toAgentId,
    taskTitle: record.taskTitle,
    safeTaskSummary: record.safeTaskSummary,
    requestedPermissions: record.grantedPermissions,
    contextProjection: record.contextProjection,
    tracePath: record.tracePath,
    timestamp: record.createdAt,
    metadata: record.metadata,
  }, policy).errors.slice();
  if (record.schemaVersion !== MULTI_AGENT_SCHEMA_VERSION) errors.push(createAgentError('AGENT_SCHEMA_VERSION_INVALID', 'Unsupported delegation schema version.'));
  if (!isNonEmptyString(record.delegationId)) stringError(errors, 'delegationId', 'AGENT_DELEGATION_ID_INVALID');
  if (!['proposed', 'accepted', 'rejected', 'completed', 'cancelled'].includes(record.status)) errors.push(createAgentError('AGENT_DELEGATION_STATUS_INVALID', 'Delegation status is invalid.'));
  if (record.acceptedAt !== undefined && !isStrictAgentTimestamp(record.acceptedAt)) errors.push(createAgentError('AGENT_TIMESTAMP_INVALID', 'acceptedAt must be canonical ISO.'));
  if (record.completedAt !== undefined && !isStrictAgentTimestamp(record.completedAt)) errors.push(createAgentError('AGENT_TIMESTAMP_INVALID', 'completedAt must be canonical ISO.'));
  return result(errors);
};

export const validateAgentMessage = (message: AgentMessage, policy: AgentCoordinationPolicy): AgentValidationResult => {
  const errors: AgentError[] = [];
  if (message.schemaVersion !== MULTI_AGENT_SCHEMA_VERSION) errors.push(createAgentError('AGENT_SCHEMA_VERSION_INVALID', 'Unsupported message schema version.'));
  if (!isNonEmptyString(message.messageId)) stringError(errors, 'messageId', 'AGENT_MESSAGE_ID_INVALID');
  if (!isAgentMessageType(message.type)) errors.push(createAgentError('AGENT_MESSAGE_TYPE_INVALID', 'Message type is invalid.'));
  if (!isNonEmptyString(message.fromAgentId) || !isNonEmptyString(message.toAgentId) || !isNonEmptyString(message.correlationId)) errors.push(createAgentError('AGENT_MESSAGE_ROUTE_INVALID', 'Message routing fields are required.'));
  if (!isNonEmptyString(message.payloadSummary)) stringError(errors, 'payloadSummary', 'AGENT_MESSAGE_PAYLOAD_INVALID');
  errors.push(...validateAgentContextProjection(message.contextProjection, policy).errors);
  if (!Array.isArray(message.tracePath) || message.tracePath.some((agentId) => !isNonEmptyString(agentId)) || message.tracePath.length > policy.maxTraceLength) errors.push(createAgentError('AGENT_TRACE_INVALID', 'Message trace path is invalid or exceeds policy.'));
  if (typeof message.requiresAck !== 'boolean') errors.push(createAgentError('AGENT_MESSAGE_ACK_FLAG_INVALID', 'requiresAck must be a boolean.'));
  if (!isStrictAgentTimestamp(message.timestamp)) errors.push(createAgentError('AGENT_TIMESTAMP_INVALID', 'timestamp must be canonical ISO.'));
  if (message.ackedAt !== undefined && !isStrictAgentTimestamp(message.ackedAt)) errors.push(createAgentError('AGENT_TIMESTAMP_INVALID', 'ackedAt must be canonical ISO.'));
  if (!isAgentMetadata(message.metadata)) errors.push(createAgentError('AGENT_METADATA_INVALID', 'Message metadata must be JSON-safe scalar metadata.'));
  if (containsUnsafeContextMarker([message.payloadSummary, message.metadata])) errors.push(createAgentError('AGENT_MESSAGE_UNSAFE', 'Message contains unsafe markers.'));
  return result(errors);
};

export const validateAgentCoordinationPolicy = (policy: AgentCoordinationPolicy): AgentValidationResult => {
  const errors: AgentError[] = [];
  if (policy.schemaVersion !== MULTI_AGENT_SCHEMA_VERSION) errors.push(createAgentError('AGENT_SCHEMA_VERSION_INVALID', 'Unsupported agent policy schema version.'));
  if (!isNonEmptyString(policy.policyId)) stringError(errors, 'policyId', 'AGENT_POLICY_ID_INVALID');
  if (policy.allowedRoles.length === 0 || policy.allowedRoles.some((role) => !isAgentRole(role))) errors.push(createAgentError('AGENT_ALLOWED_ROLES_INVALID', 'allowedRoles must contain valid roles.'));
  if (policy.requireDistinctResponsibility !== true || policy.requireLeastPrivilege !== true || policy.requireAcknowledgement !== true) errors.push(createAgentError('AGENT_POLICY_SAFETY_INVALID', 'Agent safety policy flags must remain enabled.'));
  if (!Number.isInteger(policy.maxDelegationDepth) || policy.maxDelegationDepth < 1) errors.push(createAgentError('AGENT_MAX_DELEGATION_DEPTH_INVALID', 'maxDelegationDepth must be a positive integer.'));
  if (!Number.isInteger(policy.maxTraceLength) || policy.maxTraceLength < 1) errors.push(createAgentError('AGENT_MAX_TRACE_INVALID', 'maxTraceLength must be a positive integer.'));
  if (!Number.isInteger(policy.maxContextRefs) || policy.maxContextRefs < 1) errors.push(createAgentError('AGENT_MAX_CONTEXT_REFS_INVALID', 'maxContextRefs must be a positive integer.'));
  if (!isAgentMetadata(policy.metadata)) errors.push(createAgentError('AGENT_METADATA_INVALID', 'Policy metadata must be JSON-safe scalar metadata.'));
  return result(errors);
};
