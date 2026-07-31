import path from 'node:path';

import {
  SECURE_AGENT_WORKSPACE_SCHEMA_VERSION,
  createSecureWorkspaceError,
  createSecureWorkspaceMetadata,
  isSecureWorkspaceMetadata,
  isSecureWorkspaceNetworkMethod,
  isSecureWorkspaceNetworkProtocol,
  isSecureWorkspaceOperation,
  type SecureAgentWorkspacePolicy,
  type SecureWorkspaceArtifactRecord,
  type SecureWorkspaceArtifactRequest,
  type SecureWorkspaceChangeRef,
  type SecureWorkspaceCommandRequest,
  type SecureWorkspaceError,
  type SecureWorkspaceNetworkRequest,
  type SecureWorkspacePathRequest,
  type SecureWorkspaceRollbackPlan,
  type SecureWorkspaceSnapshotRecord,
  type SecureWorkspaceSnapshotRequest,
  type SecureWorkspaceValidationResult,
} from './secure-workspace-models.js';

const ISO_TIMESTAMP_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const CONTROL_CHARACTER_PATTERN = /[\u0000-\u001f\u007f]/u;
const FINGERPRINT_PATTERN = /^sha256:[a-f0-9]{64}$/u;

const isNonEmptyString = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;

export const isStrictSecureWorkspaceTimestamp = (value: unknown): value is string => {
  if (typeof value !== 'string' || !ISO_TIMESTAMP_PATTERN.test(value)) return false;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) && new Date(parsed).toISOString() === value;
};

const result = (errors: readonly SecureWorkspaceError[] = Object.freeze([])): SecureWorkspaceValidationResult => Object.freeze({
  valid: errors.length === 0,
  warnings: Object.freeze([]),
  errors: Object.freeze([...errors]),
});

const pushStringError = (errors: SecureWorkspaceError[], field: string, code: string): void => {
  errors.push(createSecureWorkspaceError(code, `${field} must be a non-empty string.`));
};

const hasControlCharacters = (value: string): boolean => CONTROL_CHARACTER_PATTERN.test(value);

const isValidPort = (value: unknown): value is number =>
  value === undefined || (Number.isInteger(value) && (value as number) >= 1 && (value as number) <= 65_535);

const isValidRelativePolicyPath = (value: string): boolean => {
  if (!isNonEmptyString(value) || value.includes('\0') || hasControlCharacters(value)) return false;
  if (path.isAbsolute(value)) return false;
  const normalized = path.posix.normalize(value.replace(/\\/gu, '/'));
  return normalized === '.' || (!normalized.startsWith('../') && normalized !== '..');
};

const validateFingerprint = (value: unknown, field: string, errors: SecureWorkspaceError[]): void => {
  if (value !== undefined && (typeof value !== 'string' || !FINGERPRINT_PATTERN.test(value))) {
    errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_FINGERPRINT_INVALID', `${field} must be a sha256 fingerprint.`));
  }
};

export const validateSecureAgentWorkspacePolicy = (policy: SecureAgentWorkspacePolicy): SecureWorkspaceValidationResult => {
  const errors: SecureWorkspaceError[] = [];
  if (policy.schemaVersion !== SECURE_AGENT_WORKSPACE_SCHEMA_VERSION) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_SCHEMA_VERSION_INVALID', 'Unsupported secure workspace schema version.'));
  if (!isNonEmptyString(policy.policyId)) pushStringError(errors, 'policyId', 'SECURE_WORKSPACE_POLICY_ID_INVALID');
  if (!isSecureWorkspaceMetadata(policy.metadata)) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_METADATA_INVALID', 'Policy metadata must be JSON-safe scalar metadata.'));
  if (!isNonEmptyString(policy.paths.workspaceRoot) || !path.isAbsolute(policy.paths.workspaceRoot) || policy.paths.workspaceRoot.includes('\0')) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_ROOT_INVALID', 'workspaceRoot must be an absolute path.'));
  if (policy.paths.allowedPathPrefixes.length === 0 || policy.paths.allowedPathPrefixes.some((prefix) => !isValidRelativePolicyPath(prefix))) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_ALLOWED_PREFIX_INVALID', 'allowedPathPrefixes must contain relative workspace paths.'));
  if (policy.paths.deniedPathSegments.some((segment) => !isNonEmptyString(segment) || segment.includes('/') || segment.includes('\\') || segment === '.' || segment === '..')) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_DENIED_SEGMENT_INVALID', 'deniedPathSegments must contain path segment names.'));
  for (const symlink of policy.paths.knownSymlinks) {
    if (!isValidRelativePolicyPath(symlink.linkPath) || !isNonEmptyString(symlink.targetPath) || symlink.targetPath.includes('\0')) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_SYMLINK_INVALID', 'Known symlinks require a relative linkPath and non-empty targetPath.'));
  }
  if (policy.commands.allowRawShell !== false) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_RAW_SHELL_POLICY_INVALID', 'Raw shell execution must remain disabled.'));
  if (policy.commands.allowedExecutables.length === 0 || policy.commands.allowedExecutables.some((executable) => !isNonEmptyString(executable) || hasControlCharacters(executable))) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_COMMAND_ALLOWLIST_INVALID', 'Command allowlist must contain executable names.'));
  if (policy.commands.blockedArgTokens.some((token) => !isNonEmptyString(token))) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_BLOCKED_ARG_TOKEN_INVALID', 'Blocked argument tokens must be non-empty.'));
  if (!Number.isInteger(policy.commands.timeoutMs) || policy.commands.timeoutMs < 1 || policy.commands.timeoutMs > policy.limits.timeoutMs) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_COMMAND_TIMEOUT_INVALID', 'Command timeout must be within workspace limits.'));
  if (policy.network.defaultAccess !== 'deny') errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_NETWORK_DEFAULT_INVALID', 'Network defaultAccess must be deny.'));
  for (const target of policy.network.allowedTargets) {
    if (!isSecureWorkspaceNetworkProtocol(target.protocol) || !isNonEmptyString(target.host) || !isValidPort(target.port) || (target.pathPrefix !== undefined && !target.pathPrefix.startsWith('/'))) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_NETWORK_TARGET_INVALID', 'Allowed network targets must define protocol, host, optional port, and optional absolute pathPrefix.'));
  }
  for (const [key, value] of Object.entries(policy.limits)) {
    if (!Number.isInteger(value) || value < 1) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_LIMIT_INVALID', `${key} must be a positive integer.`));
  }
  return result(errors);
};

export const validateSecureWorkspacePathRequest = (request: SecureWorkspacePathRequest): SecureWorkspaceValidationResult => {
  const errors: SecureWorkspaceError[] = [];
  if (!isNonEmptyString(request.requestId)) pushStringError(errors, 'requestId', 'SECURE_WORKSPACE_REQUEST_ID_INVALID');
  if (!isSecureWorkspaceOperation(request.operation)) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_OPERATION_INVALID', 'Unsupported workspace operation.'));
  if (!isNonEmptyString(request.requestedPath) || request.requestedPath.includes('\0') || hasControlCharacters(request.requestedPath)) pushStringError(errors, 'requestedPath', 'SECURE_WORKSPACE_PATH_INVALID');
  if (!isStrictSecureWorkspaceTimestamp(request.timestamp)) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_TIMESTAMP_INVALID', 'timestamp must be a canonical ISO timestamp.'));
  if (!isSecureWorkspaceMetadata(request.metadata)) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_METADATA_INVALID', 'Request metadata must be JSON-safe scalar metadata.'));
  return result(errors);
};

export const validateSecureWorkspaceCommandRequest = (request: SecureWorkspaceCommandRequest): SecureWorkspaceValidationResult => {
  const errors: SecureWorkspaceError[] = [];
  if (!isNonEmptyString(request.requestId)) pushStringError(errors, 'requestId', 'SECURE_WORKSPACE_REQUEST_ID_INVALID');
  if (!isNonEmptyString(request.executable) || hasControlCharacters(request.executable)) pushStringError(errors, 'executable', 'SECURE_WORKSPACE_EXECUTABLE_INVALID');
  if (!Array.isArray(request.args) || request.args.some((arg) => typeof arg !== 'string' || hasControlCharacters(arg))) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_ARGS_INVALID', 'args must be strings without control characters.'));
  if (request.cwd !== undefined && (!isNonEmptyString(request.cwd) || request.cwd.includes('\0') || hasControlCharacters(request.cwd))) pushStringError(errors, 'cwd', 'SECURE_WORKSPACE_CWD_INVALID');
  if (request.rawCommand !== undefined && (typeof request.rawCommand !== 'string' || hasControlCharacters(request.rawCommand))) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_RAW_COMMAND_INVALID', 'rawCommand must be a string without control characters.'));
  if (request.timeoutMs !== undefined && (!Number.isInteger(request.timeoutMs) || request.timeoutMs < 1)) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_TIMEOUT_INVALID', 'timeoutMs must be a positive integer.'));
  if (!isStrictSecureWorkspaceTimestamp(request.timestamp)) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_TIMESTAMP_INVALID', 'timestamp must be a canonical ISO timestamp.'));
  if (!isSecureWorkspaceMetadata(request.metadata)) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_METADATA_INVALID', 'Request metadata must be JSON-safe scalar metadata.'));
  return result(errors);
};

export const validateSecureWorkspaceNetworkRequest = (request: SecureWorkspaceNetworkRequest): SecureWorkspaceValidationResult => {
  const errors: SecureWorkspaceError[] = [];
  if (!isNonEmptyString(request.requestId)) pushStringError(errors, 'requestId', 'SECURE_WORKSPACE_REQUEST_ID_INVALID');
  if (!isSecureWorkspaceNetworkProtocol(request.protocol)) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_NETWORK_PROTOCOL_INVALID', 'Unsupported network protocol.'));
  if (!isNonEmptyString(request.host) || hasControlCharacters(request.host)) pushStringError(errors, 'host', 'SECURE_WORKSPACE_NETWORK_HOST_INVALID');
  if (!isValidPort(request.port)) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_NETWORK_PORT_INVALID', 'port must be from 1 to 65535.'));
  if (request.path !== undefined && (!request.path.startsWith('/') || hasControlCharacters(request.path))) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_NETWORK_PATH_INVALID', 'Network path must start with /.'));
  if (request.method !== undefined && !isSecureWorkspaceNetworkMethod(request.method)) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_NETWORK_METHOD_INVALID', 'Unsupported network method.'));
  if (!isStrictSecureWorkspaceTimestamp(request.timestamp)) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_TIMESTAMP_INVALID', 'timestamp must be a canonical ISO timestamp.'));
  if (!isSecureWorkspaceMetadata(request.metadata)) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_METADATA_INVALID', 'Request metadata must be JSON-safe scalar metadata.'));
  return result(errors);
};

export const validateSecureWorkspaceArtifactRequest = (request: SecureWorkspaceArtifactRequest): SecureWorkspaceValidationResult => {
  const errors: SecureWorkspaceError[] = [];
  if (!isNonEmptyString(request.artifactId)) pushStringError(errors, 'artifactId', 'SECURE_WORKSPACE_ARTIFACT_ID_INVALID');
  if (!isNonEmptyString(request.sourceRequestId)) pushStringError(errors, 'sourceRequestId', 'SECURE_WORKSPACE_SOURCE_REQUEST_ID_INVALID');
  if (!isNonEmptyString(request.fileName) || request.fileName.includes('/') || request.fileName.includes('\\') || hasControlCharacters(request.fileName)) pushStringError(errors, 'fileName', 'SECURE_WORKSPACE_ARTIFACT_NAME_INVALID');
  if (!isNonEmptyString(request.mimeType) || hasControlCharacters(request.mimeType)) pushStringError(errors, 'mimeType', 'SECURE_WORKSPACE_ARTIFACT_MIME_INVALID');
  if (!Number.isInteger(request.byteLength) || request.byteLength < 0) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_ARTIFACT_SIZE_INVALID', 'byteLength must be a non-negative integer.'));
  validateFingerprint(request.contentFingerprint, 'contentFingerprint', errors);
  if (!isStrictSecureWorkspaceTimestamp(request.timestamp)) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_TIMESTAMP_INVALID', 'timestamp must be a canonical ISO timestamp.'));
  if (!isSecureWorkspaceMetadata(request.metadata)) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_METADATA_INVALID', 'Request metadata must be JSON-safe scalar metadata.'));
  return result(errors);
};

const validateChangeRef = (change: SecureWorkspaceChangeRef, errors: SecureWorkspaceError[]): void => {
  if (!isNonEmptyString(change.path) || change.path.includes('\0') || hasControlCharacters(change.path)) pushStringError(errors, 'change.path', 'SECURE_WORKSPACE_CHANGE_PATH_INVALID');
  if (change.operation !== 'filesystem.write' && change.operation !== 'filesystem.delete') errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_CHANGE_OPERATION_INVALID', 'Snapshot changes must be write or delete operations.'));
  validateFingerprint(change.beforeFingerprint, 'beforeFingerprint', errors);
  validateFingerprint(change.afterFingerprint, 'afterFingerprint', errors);
  if (!isNonEmptyString(change.safeSummary)) pushStringError(errors, 'change.safeSummary', 'SECURE_WORKSPACE_CHANGE_SUMMARY_INVALID');
  if (!isSecureWorkspaceMetadata(change.metadata)) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_METADATA_INVALID', 'Change metadata must be JSON-safe scalar metadata.'));
};

export const validateSecureWorkspaceSnapshotRequest = (request: SecureWorkspaceSnapshotRequest): SecureWorkspaceValidationResult => {
  const errors: SecureWorkspaceError[] = [];
  if (!isNonEmptyString(request.snapshotId)) pushStringError(errors, 'snapshotId', 'SECURE_WORKSPACE_SNAPSHOT_ID_INVALID');
  if (!isStrictSecureWorkspaceTimestamp(request.timestamp)) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_TIMESTAMP_INVALID', 'timestamp must be a canonical ISO timestamp.'));
  if (!Array.isArray(request.changes) || request.changes.length === 0) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_SNAPSHOT_EMPTY', 'Snapshot requires at least one change.'));
  for (const change of request.changes) validateChangeRef(change, errors);
  if (!isSecureWorkspaceMetadata(request.metadata)) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_METADATA_INVALID', 'Snapshot metadata must be JSON-safe scalar metadata.'));
  return result(errors);
};

export const validateSecureWorkspaceArtifactRecord = (record: SecureWorkspaceArtifactRecord): SecureWorkspaceValidationResult => {
  const errors = validateSecureWorkspaceArtifactRequest({
    artifactId: record.artifactId,
    sourceRequestId: record.sourceRequestId,
    fileName: record.fileName,
    mimeType: record.mimeType,
    byteLength: record.byteLength,
    contentFingerprint: record.fingerprint,
    timestamp: record.quarantinedAt,
    metadata: record.metadata,
  }).errors.slice();
  if (record.schemaVersion !== SECURE_AGENT_WORKSPACE_SCHEMA_VERSION) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_SCHEMA_VERSION_INVALID', 'Unsupported artifact schema version.'));
  if (!['quarantined', 'released', 'discarded'].includes(record.status)) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_ARTIFACT_STATUS_INVALID', 'Unsupported artifact status.'));
  if (!isNonEmptyString(record.quarantineReason)) pushStringError(errors, 'quarantineReason', 'SECURE_WORKSPACE_QUARANTINE_REASON_INVALID');
  if (record.releasedAt !== undefined && !isStrictSecureWorkspaceTimestamp(record.releasedAt)) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_TIMESTAMP_INVALID', 'releasedAt must be canonical ISO.'));
  if (record.discardedAt !== undefined && !isStrictSecureWorkspaceTimestamp(record.discardedAt)) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_TIMESTAMP_INVALID', 'discardedAt must be canonical ISO.'));
  return result(errors);
};

export const validateSecureWorkspaceSnapshotRecord = (record: SecureWorkspaceSnapshotRecord): SecureWorkspaceValidationResult => {
  const validation = validateSecureWorkspaceSnapshotRequest({
    snapshotId: record.snapshotId,
    timestamp: record.capturedAt,
    changes: record.changes,
    metadata: record.metadata,
  });
  const errors = validation.errors.slice();
  if (record.schemaVersion !== SECURE_AGENT_WORKSPACE_SCHEMA_VERSION) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_SCHEMA_VERSION_INVALID', 'Unsupported snapshot schema version.'));
  return result(errors);
};

export const validateSecureWorkspaceRollbackPlan = (plan: SecureWorkspaceRollbackPlan): SecureWorkspaceValidationResult => {
  const errors: SecureWorkspaceError[] = [];
  if (plan.schemaVersion !== SECURE_AGENT_WORKSPACE_SCHEMA_VERSION) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_SCHEMA_VERSION_INVALID', 'Unsupported rollback schema version.'));
  if (!isNonEmptyString(plan.rollbackId)) pushStringError(errors, 'rollbackId', 'SECURE_WORKSPACE_ROLLBACK_ID_INVALID');
  if (!isNonEmptyString(plan.snapshotId)) pushStringError(errors, 'snapshotId', 'SECURE_WORKSPACE_SNAPSHOT_ID_INVALID');
  if (!isStrictSecureWorkspaceTimestamp(plan.plannedAt)) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_TIMESTAMP_INVALID', 'plannedAt must be canonical ISO.'));
  if (plan.entries.length === 0) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_ROLLBACK_EMPTY', 'Rollback requires entries.'));
  for (const entry of plan.entries) {
    if (!isNonEmptyString(entry.path)) pushStringError(errors, 'entry.path', 'SECURE_WORKSPACE_ROLLBACK_PATH_INVALID');
    if (!['delete_created', 'restore_previous', 'restore_deleted'].includes(entry.rollbackOperation)) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_ROLLBACK_OPERATION_INVALID', 'Unsupported rollback operation.'));
    validateFingerprint(entry.expectedFingerprint, 'expectedFingerprint', errors);
    if (!isNonEmptyString(entry.safeSummary)) pushStringError(errors, 'entry.safeSummary', 'SECURE_WORKSPACE_ROLLBACK_SUMMARY_INVALID');
    if (!isSecureWorkspaceMetadata(entry.metadata)) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_METADATA_INVALID', 'Rollback metadata must be JSON-safe scalar metadata.'));
  }
  if (!isSecureWorkspaceMetadata(plan.metadata)) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_METADATA_INVALID', 'Rollback plan metadata must be JSON-safe scalar metadata.'));
  return result(errors);
};

export const cloneSecureWorkspaceMetadata = createSecureWorkspaceMetadata;
