export const SECURE_AGENT_WORKSPACE_SCHEMA_VERSION = '1.0';

export type SecureWorkspaceOperation = 'filesystem.read' | 'filesystem.write' | 'filesystem.delete';

export const SECURE_WORKSPACE_OPERATIONS = Object.freeze([
  'filesystem.read',
  'filesystem.write',
  'filesystem.delete',
] as const satisfies readonly SecureWorkspaceOperation[]);

export const isSecureWorkspaceOperation = (value: unknown): value is SecureWorkspaceOperation =>
  typeof value === 'string' && SECURE_WORKSPACE_OPERATIONS.includes(value as SecureWorkspaceOperation);

export type SecureWorkspaceDecision = 'allow' | 'deny';
export type SecureWorkspaceNetworkProtocol = 'https' | 'http' | 'tcp';

export const SECURE_WORKSPACE_NETWORK_PROTOCOLS = Object.freeze([
  'https',
  'http',
  'tcp',
] as const satisfies readonly SecureWorkspaceNetworkProtocol[]);

export const isSecureWorkspaceNetworkProtocol = (value: unknown): value is SecureWorkspaceNetworkProtocol =>
  typeof value === 'string' && SECURE_WORKSPACE_NETWORK_PROTOCOLS.includes(value as SecureWorkspaceNetworkProtocol);

export type SecureWorkspaceNetworkMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export const SECURE_WORKSPACE_NETWORK_METHODS = Object.freeze([
  'GET',
  'POST',
  'PUT',
  'PATCH',
  'DELETE',
] as const satisfies readonly SecureWorkspaceNetworkMethod[]);

export const isSecureWorkspaceNetworkMethod = (value: unknown): value is SecureWorkspaceNetworkMethod =>
  typeof value === 'string' && SECURE_WORKSPACE_NETWORK_METHODS.includes(value as SecureWorkspaceNetworkMethod);

export type SecureWorkspaceArtifactStatus = 'quarantined' | 'released' | 'discarded';

export const SECURE_WORKSPACE_ARTIFACT_STATUSES = Object.freeze([
  'quarantined',
  'released',
  'discarded',
] as const satisfies readonly SecureWorkspaceArtifactStatus[]);

export const isSecureWorkspaceArtifactStatus = (value: unknown): value is SecureWorkspaceArtifactStatus =>
  typeof value === 'string' && SECURE_WORKSPACE_ARTIFACT_STATUSES.includes(value as SecureWorkspaceArtifactStatus);

export type SecureWorkspaceRollbackOperation = 'delete_created' | 'restore_previous' | 'restore_deleted';

export type SecureWorkspaceMetadataValue = string | number | boolean | null;
export type SecureWorkspaceMetadata = Readonly<Record<string, SecureWorkspaceMetadataValue>>;

export const createSecureWorkspaceMetadata = (
  metadata: SecureWorkspaceMetadata = Object.freeze({}),
): SecureWorkspaceMetadata => Object.freeze({ ...metadata });

export const isSecureWorkspaceMetadata = (value: unknown): value is SecureWorkspaceMetadata => {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  return Object.entries(value as Readonly<Record<string, unknown>>).every(([key, nested]) =>
    key.trim().length > 0 &&
    (nested === null ||
      typeof nested === 'string' ||
      typeof nested === 'boolean' ||
      (typeof nested === 'number' && Number.isFinite(nested))),
  );
};

export type SecureWorkspaceLimits = Readonly<{
  maxPathBytes: number;
  maxCommandArgs: number;
  maxCommandArgBytes: number;
  maxArtifactBytes: number;
  maxSnapshotEntries: number;
  maxRollbackEntries: number;
  timeoutMs: number;
}>;

export type SecureWorkspaceSymlink = Readonly<{
  linkPath: string;
  targetPath: string;
}>;

export type SecureWorkspacePathPolicy = Readonly<{
  workspaceRoot: string;
  allowedPathPrefixes: readonly string[];
  deniedPathSegments: readonly string[];
  knownSymlinks: readonly SecureWorkspaceSymlink[];
  followSymlinks: boolean;
}>;

export type SecureWorkspaceCommandPolicy = Readonly<{
  allowRawShell: false;
  allowedExecutables: readonly string[];
  blockedArgTokens: readonly string[];
  timeoutMs: number;
}>;

export type SecureWorkspaceNetworkTarget = Readonly<{
  protocol: SecureWorkspaceNetworkProtocol;
  host: string;
  port?: number;
  pathPrefix?: string;
}>;

export type SecureWorkspaceNetworkPolicy = Readonly<{
  defaultAccess: 'deny';
  allowedTargets: readonly SecureWorkspaceNetworkTarget[];
  allowPrivateNetwork: boolean;
}>;

export type SecureAgentWorkspacePolicy = Readonly<{
  schemaVersion: typeof SECURE_AGENT_WORKSPACE_SCHEMA_VERSION;
  policyId: string;
  paths: SecureWorkspacePathPolicy;
  commands: SecureWorkspaceCommandPolicy;
  network: SecureWorkspaceNetworkPolicy;
  limits: SecureWorkspaceLimits;
  metadata: SecureWorkspaceMetadata;
}>;

export type SecureWorkspaceError = Readonly<{
  code: string;
  message: string;
  retryable: boolean;
  severity: 'error' | 'critical';
  metadata: SecureWorkspaceMetadata;
}>;

export type SecureWorkspaceWarning = Readonly<{
  code: string;
  message: string;
  severity: 'info' | 'warning';
  metadata: SecureWorkspaceMetadata;
}>;

export type SecureWorkspaceAuditEventType =
  | 'secure.workspace.path.allowed'
  | 'secure.workspace.path.denied'
  | 'secure.workspace.command.allowed'
  | 'secure.workspace.command.denied'
  | 'secure.workspace.network.allowed'
  | 'secure.workspace.network.denied'
  | 'secure.workspace.artifact.quarantined'
  | 'secure.workspace.artifact.released'
  | 'secure.workspace.artifact.discarded'
  | 'secure.workspace.snapshot.captured'
  | 'secure.workspace.rollback.planned'
  | 'secure.workspace.cleared';

export type SecureWorkspaceAuditEvent = Readonly<{
  eventId: string;
  requestId: string;
  sequence: number;
  eventType: SecureWorkspaceAuditEventType;
  decision: SecureWorkspaceDecision;
  timestamp: string;
  safeSummary: string;
  metadata: SecureWorkspaceMetadata;
}>;

export type SecureWorkspaceValidationResult = Readonly<{
  valid: boolean;
  warnings: readonly SecureWorkspaceWarning[];
  errors: readonly SecureWorkspaceError[];
}>;

export type SecureWorkspacePathRequest = Readonly<{
  requestId: string;
  operation: SecureWorkspaceOperation;
  requestedPath: string;
  timestamp: string;
  metadata: SecureWorkspaceMetadata;
}>;

export type SecureWorkspacePathEvaluation = Readonly<{
  requestId: string;
  operation: SecureWorkspaceOperation;
  decision: SecureWorkspaceDecision;
  allowed: boolean;
  requiresApproval: boolean;
  reason: string;
  workspaceRoot: string;
  canonicalPath?: string;
  relativePath?: string;
  warnings: readonly SecureWorkspaceWarning[];
  errors: readonly SecureWorkspaceError[];
  auditEvent: SecureWorkspaceAuditEvent;
  metadata: SecureWorkspaceMetadata;
}>;

export type SecureWorkspaceCommandRequest = Readonly<{
  requestId: string;
  executable: string;
  args: readonly string[];
  cwd?: string;
  rawCommand?: string;
  timeoutMs?: number;
  timestamp: string;
  metadata: SecureWorkspaceMetadata;
}>;

export type SecureWorkspaceCommandContract = Readonly<{
  argv: readonly string[];
  cwd: string;
  timeoutMs: number;
  shell: false;
  outputTrust: 'untrusted';
}>;

export type SecureWorkspaceCommandEvaluation = Readonly<{
  requestId: string;
  decision: SecureWorkspaceDecision;
  allowed: boolean;
  requiresApproval: true;
  reason: string;
  contract?: SecureWorkspaceCommandContract;
  warnings: readonly SecureWorkspaceWarning[];
  errors: readonly SecureWorkspaceError[];
  auditEvent: SecureWorkspaceAuditEvent;
  metadata: SecureWorkspaceMetadata;
}>;

export type SecureWorkspaceNetworkRequest = Readonly<{
  requestId: string;
  protocol: SecureWorkspaceNetworkProtocol;
  host: string;
  port?: number;
  path?: string;
  method?: SecureWorkspaceNetworkMethod;
  timestamp: string;
  metadata: SecureWorkspaceMetadata;
}>;

export type SecureWorkspaceNetworkEvaluation = Readonly<{
  requestId: string;
  decision: SecureWorkspaceDecision;
  allowed: boolean;
  requiresApproval: true;
  reason: string;
  normalizedTarget?: SecureWorkspaceNetworkTarget;
  warnings: readonly SecureWorkspaceWarning[];
  errors: readonly SecureWorkspaceError[];
  auditEvent: SecureWorkspaceAuditEvent;
  metadata: SecureWorkspaceMetadata;
}>;

export type SecureWorkspaceArtifactRequest = Readonly<{
  artifactId: string;
  sourceRequestId: string;
  fileName: string;
  mimeType: string;
  byteLength: number;
  contentFingerprint?: string;
  timestamp: string;
  metadata: SecureWorkspaceMetadata;
}>;

export type SecureWorkspaceArtifactRecord = Readonly<{
  schemaVersion: typeof SECURE_AGENT_WORKSPACE_SCHEMA_VERSION;
  artifactId: string;
  sourceRequestId: string;
  fileName: string;
  mimeType: string;
  byteLength: number;
  fingerprint: string;
  status: SecureWorkspaceArtifactStatus;
  quarantinedAt: string;
  quarantineReason: string;
  releasedAt?: string;
  releasedBy?: string;
  discardedAt?: string;
  discardReason?: string;
  metadata: SecureWorkspaceMetadata;
}>;

export type SecureWorkspaceChangeOperation = 'filesystem.write' | 'filesystem.delete';

export type SecureWorkspaceChangeRef = Readonly<{
  path: string;
  operation: SecureWorkspaceChangeOperation;
  beforeFingerprint?: string;
  afterFingerprint?: string;
  safeSummary: string;
  metadata: SecureWorkspaceMetadata;
}>;

export type SecureWorkspaceSnapshotRequest = Readonly<{
  snapshotId: string;
  timestamp: string;
  changes: readonly SecureWorkspaceChangeRef[];
  metadata: SecureWorkspaceMetadata;
}>;

export type SecureWorkspaceSnapshotRecord = Readonly<{
  schemaVersion: typeof SECURE_AGENT_WORKSPACE_SCHEMA_VERSION;
  snapshotId: string;
  capturedAt: string;
  changes: readonly SecureWorkspaceChangeRef[];
  metadata: SecureWorkspaceMetadata;
}>;

export type SecureWorkspaceRollbackEntry = Readonly<{
  path: string;
  rollbackOperation: SecureWorkspaceRollbackOperation;
  expectedFingerprint?: string;
  safeSummary: string;
  metadata: SecureWorkspaceMetadata;
}>;

export type SecureWorkspaceRollbackPlan = Readonly<{
  schemaVersion: typeof SECURE_AGENT_WORKSPACE_SCHEMA_VERSION;
  rollbackId: string;
  snapshotId: string;
  plannedAt: string;
  entries: readonly SecureWorkspaceRollbackEntry[];
  metadata: SecureWorkspaceMetadata;
}>;

export type SecureWorkspaceResult<TValue = unknown> = Readonly<{
  ok: boolean;
  value?: TValue;
  values: readonly TValue[];
  warnings: readonly SecureWorkspaceWarning[];
  errors: readonly SecureWorkspaceError[];
  auditEvents: readonly SecureWorkspaceAuditEvent[];
  metadata: SecureWorkspaceMetadata;
}>;

export const createSecureWorkspaceError = (
  code: string,
  message: string,
  metadata: SecureWorkspaceMetadata = Object.freeze({}),
  retryable = false,
): SecureWorkspaceError => Object.freeze({
  code,
  message,
  retryable,
  severity: 'error',
  metadata: createSecureWorkspaceMetadata(metadata),
});

export const createSecureWorkspaceWarning = (
  code: string,
  message: string,
  metadata: SecureWorkspaceMetadata = Object.freeze({}),
): SecureWorkspaceWarning => Object.freeze({
  code,
  message,
  severity: 'warning',
  metadata: createSecureWorkspaceMetadata(metadata),
});

const sanitizeSegment = (value: string): string => {
  const normalized = value.trim().toLowerCase().replace(/[^a-z0-9]+/gu, '.').replace(/^\.+|\.+$/gu, '');
  return normalized.length > 0 ? normalized : 'ref';
};

export const deterministicSecureWorkspaceAuditEventId = (requestId: string, sequence: number): string => {
  if (!Number.isInteger(sequence) || sequence < 0) throw new Error('sequence must be a non-negative integer');
  return `secure.workspace.audit.${sanitizeSegment(requestId)}.${sequence.toString().padStart(6, '0')}`;
};

export const deterministicSecureWorkspaceRollbackId = (snapshotId: string): string =>
  `secure.workspace.rollback.${sanitizeSegment(snapshotId)}`;
