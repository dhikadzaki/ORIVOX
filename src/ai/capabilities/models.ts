export const CAPABILITY_SCHEMA_VERSION = '1.0';

export type CapabilityDecision = 'allow' | 'deny' | 'review_required';

export type CapabilityRiskLevel = 'none' | 'low' | 'medium' | 'high' | 'critical';

export const CAPABILITY_RISK_LEVELS = Object.freeze([
  'none',
  'low',
  'medium',
  'high',
  'critical',
] as const satisfies readonly CapabilityRiskLevel[]);

export const isCapabilityRiskLevel = (value: unknown): value is CapabilityRiskLevel =>
  typeof value === 'string' && CAPABILITY_RISK_LEVELS.includes(value as CapabilityRiskLevel);

export type CapabilityScope = 'session' | 'project' | 'workspace' | 'external' | 'system';

export const CAPABILITY_SCOPES = Object.freeze([
  'session',
  'project',
  'workspace',
  'external',
  'system',
] as const satisfies readonly CapabilityScope[]);

export const isCapabilityScope = (value: unknown): value is CapabilityScope =>
  typeof value === 'string' && CAPABILITY_SCOPES.includes(value as CapabilityScope);

export type CapabilityPermission =
  | 'knowledge.read.safe'
  | 'session.read.safe'
  | 'stream.read.safe'
  | 'governance.read.safe'
  | 'observability.read.safe'
  | 'report.read.safe'
  | 'annotation.write.safe'
  | 'validation.write.safe'
  | 'warning.write.safe'
  | 'tool.invoke'
  | 'filesystem.read.scoped'
  | 'filesystem.write.scoped'
  | 'network.call.scoped'
  | 'shell.execute'
  | 'provider.call'
  | 'extension.invoke'
  | 'permission.modify'
  | 'secret.read';

export const CAPABILITY_PERMISSIONS = Object.freeze([
  'knowledge.read.safe',
  'session.read.safe',
  'stream.read.safe',
  'governance.read.safe',
  'observability.read.safe',
  'report.read.safe',
  'annotation.write.safe',
  'validation.write.safe',
  'warning.write.safe',
  'tool.invoke',
  'filesystem.read.scoped',
  'filesystem.write.scoped',
  'network.call.scoped',
  'shell.execute',
  'provider.call',
  'extension.invoke',
  'permission.modify',
  'secret.read',
] as const satisfies readonly CapabilityPermission[]);

export const isCapabilityPermission = (value: unknown): value is CapabilityPermission =>
  typeof value === 'string' && CAPABILITY_PERMISSIONS.includes(value as CapabilityPermission);

export type CapabilityMetadataValue = string | number | boolean | null;
export type CapabilityMetadata = Readonly<Record<string, CapabilityMetadataValue>>;

export const createCapabilityMetadata = (metadata: CapabilityMetadata = Object.freeze({})): CapabilityMetadata =>
  Object.freeze({ ...metadata });

export const isCapabilityMetadata = (value: unknown): value is CapabilityMetadata => {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  return Object.entries(value as Readonly<Record<string, unknown>>).every(([key, nested]) =>
    key.trim().length > 0 && (nested === null || typeof nested === 'string' || typeof nested === 'boolean' || (typeof nested === 'number' && Number.isFinite(nested)))
  );
};

export type CapabilityJsonObject = { readonly [key: string]: CapabilityJsonValue };
export type CapabilityJsonArray = readonly CapabilityJsonValue[];
export type CapabilityJsonValue = string | number | boolean | null | CapabilityJsonArray | CapabilityJsonObject;

export type CapabilityLimits = Readonly<{
  maxInvocationsPerExecution?: number;
  maxInputBytes?: number;
  maxOutputBytes?: number;
  timeoutMs?: number;
}>;

export type CapabilityContract = Readonly<{
  schemaVersion: typeof CAPABILITY_SCHEMA_VERSION;
  capabilityId: string;
  title: string;
  description: string;
  riskLevel: CapabilityRiskLevel;
  allowedScopes: readonly CapabilityScope[];
  permissions: readonly CapabilityPermission[];
  requiresApproval: boolean;
  limits: CapabilityLimits;
  outputTrustBoundary: 'untrusted';
  metadata: CapabilityMetadata;
}>;

export type CapabilityGrant = Readonly<{
  grantId: string;
  capabilityId: string;
  permissions: readonly CapabilityPermission[];
  scopes: readonly CapabilityScope[];
  maxRiskLevel: CapabilityRiskLevel;
  requiresApproval: boolean;
  limits: CapabilityLimits;
  metadata: CapabilityMetadata;
}>;

export type CapabilityPolicy = Readonly<{
  schemaVersion: typeof CAPABILITY_SCHEMA_VERSION;
  policyId: string;
  defaultDecision: 'deny';
  maximumAutomaticRisk: CapabilityRiskLevel;
  maximumAllowedRisk: CapabilityRiskLevel;
  forbiddenPermissions: readonly CapabilityPermission[];
  grants: readonly CapabilityGrant[];
  metadata: CapabilityMetadata;
}>;

export type CapabilityRequest = Readonly<{
  schemaVersion: typeof CAPABILITY_SCHEMA_VERSION;
  requestId: string;
  subjectId: string;
  capabilityId: string;
  requestedPermissions: readonly CapabilityPermission[];
  scope: CapabilityScope;
  intent: string;
  resourceRefs: readonly string[];
  requestedAt: string;
  metadata: CapabilityMetadata;
}>;

export type CapabilityError = Readonly<{
  code: string;
  message: string;
  retryable: boolean;
  severity: 'error' | 'critical';
  metadata: CapabilityMetadata;
}>;

export type CapabilityWarning = Readonly<{
  code: string;
  message: string;
  severity: 'info' | 'warning';
  metadata: CapabilityMetadata;
}>;

export type CapabilityValidationResult = Readonly<{
  valid: boolean;
  warnings: readonly CapabilityWarning[];
  errors: readonly CapabilityError[];
}>;

export type CapabilityAuditEvent = Readonly<{
  eventId: string;
  requestId: string;
  capabilityId: string;
  subjectId: string;
  decision: CapabilityDecision;
  riskLevel: CapabilityRiskLevel;
  timestamp: string;
  safeSummary: string;
  metadata: CapabilityMetadata;
}>;

export type CapabilityAuthorization = Readonly<{
  requestId: string;
  capabilityId: string;
  decision: CapabilityDecision;
  allowed: boolean;
  requiresReview: boolean;
  riskLevel: CapabilityRiskLevel;
  grantedPermissions: readonly CapabilityPermission[];
  deniedPermissions: readonly CapabilityPermission[];
  limits: CapabilityLimits;
  reasons: readonly string[];
  auditEvent: CapabilityAuditEvent;
  warnings: readonly CapabilityWarning[];
  errors: readonly CapabilityError[];
  metadata: CapabilityMetadata;
}>;

export type CapabilityToolResultStatus = 'succeeded' | 'failed' | 'denied';

export const CAPABILITY_TOOL_RESULT_STATUSES = Object.freeze([
  'succeeded',
  'failed',
  'denied',
] as const satisfies readonly CapabilityToolResultStatus[]);

export const isCapabilityToolResultStatus = (value: unknown): value is CapabilityToolResultStatus =>
  typeof value === 'string' && CAPABILITY_TOOL_RESULT_STATUSES.includes(value as CapabilityToolResultStatus);

export type CapabilityToolResultEnvelope = Readonly<{
  schemaVersion: typeof CAPABILITY_SCHEMA_VERSION;
  resultId: string;
  requestId: string;
  capabilityId: string;
  adapterId: string;
  status: CapabilityToolResultStatus;
  output: CapabilityJsonValue;
  outputTrust: 'untrusted';
  safeSummary: string;
  warnings: readonly CapabilityWarning[];
  errors: readonly CapabilityError[];
  metadata: CapabilityMetadata;
}>;

export const createCapabilityError = (
  code: string,
  message: string,
  metadata: CapabilityMetadata = Object.freeze({}),
  retryable = false,
): CapabilityError => Object.freeze({
  code,
  message,
  retryable,
  severity: 'error',
  metadata: createCapabilityMetadata(metadata),
});

export const createCapabilityWarning = (
  code: string,
  message: string,
  metadata: CapabilityMetadata = Object.freeze({}),
): CapabilityWarning => Object.freeze({
  code,
  message,
  severity: 'warning',
  metadata: createCapabilityMetadata(metadata),
});

const sanitizeSegment = (value: string): string => {
  const normalized = value.trim().toLowerCase().replace(/[^a-z0-9]+/gu, '.').replace(/^\.+|\.+$/gu, '');
  return normalized.length > 0 ? normalized : 'ref';
};

export const deterministicCapabilityAuditEventId = (requestId: string, sequence: number): string => {
  if (!Number.isInteger(sequence) || sequence < 0) throw new Error('sequence must be a non-negative integer');
  return `capability.audit.${sanitizeSegment(requestId)}.${sequence.toString().padStart(6, '0')}`;
};
