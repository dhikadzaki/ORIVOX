export const COMPATIBILITY_SCHEMA_VERSION = '1.0';

export type CompatibilityDomain =
  | 'session'
  | 'memory'
  | 'knowledge'
  | 'capability'
  | 'provider'
  | 'extension'
  | 'config'
  | 'workspace'
  | 'durable_execution';

export const COMPATIBILITY_DOMAINS = Object.freeze([
  'session',
  'memory',
  'knowledge',
  'capability',
  'provider',
  'extension',
  'config',
  'workspace',
  'durable_execution',
] as const satisfies readonly CompatibilityDomain[]);

export const isCompatibilityDomain = (value: unknown): value is CompatibilityDomain =>
  typeof value === 'string' && COMPATIBILITY_DOMAINS.includes(value as CompatibilityDomain);

export type MigrationRiskLevel = 'low' | 'medium' | 'high' | 'critical';

export const MIGRATION_RISK_LEVELS = Object.freeze([
  'low',
  'medium',
  'high',
  'critical',
] as const satisfies readonly MigrationRiskLevel[]);

export const isMigrationRiskLevel = (value: unknown): value is MigrationRiskLevel =>
  typeof value === 'string' && MIGRATION_RISK_LEVELS.includes(value as MigrationRiskLevel);

export type MigrationPlanStatus = 'planned' | 'blocked' | 'noop';
export type MigrationDecision = 'allow' | 'deny' | 'noop';
export type MigrationDryRunStatus = 'passed' | 'failed';
export type MigrationLockStatus = 'active' | 'released' | 'expired';

export type CompatibilityMetadataValue = string | number | boolean | null;
export type CompatibilityMetadata = Readonly<Record<string, CompatibilityMetadataValue>>;

export const createCompatibilityMetadata = (
  metadata: CompatibilityMetadata = Object.freeze({}),
): CompatibilityMetadata => Object.freeze({ ...metadata });

export const isCompatibilityMetadata = (value: unknown): value is CompatibilityMetadata => {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  return Object.entries(value as Readonly<Record<string, unknown>>).every(([key, nested]) =>
    key.trim().length > 0 &&
    (nested === null ||
      typeof nested === 'string' ||
      typeof nested === 'boolean' ||
      (typeof nested === 'number' && Number.isFinite(nested))),
  );
};

export type CompatibilityError = Readonly<{
  code: string;
  message: string;
  retryable: boolean;
  severity: 'error' | 'critical';
  metadata: CompatibilityMetadata;
}>;

export type CompatibilityWarning = Readonly<{
  code: string;
  message: string;
  severity: 'info' | 'warning';
  metadata: CompatibilityMetadata;
}>;

export type CompatibilityValidationResult = Readonly<{
  valid: boolean;
  warnings: readonly CompatibilityWarning[];
  errors: readonly CompatibilityError[];
}>;

export type MigrationStep = Readonly<{
  schemaVersion: typeof COMPATIBILITY_SCHEMA_VERSION;
  migrationId: string;
  domain: CompatibilityDomain;
  fromVersion: string;
  toVersion: string;
  title: string;
  description: string;
  riskLevel: MigrationRiskLevel;
  destructive: boolean;
  requiresApproval: boolean;
  requiresLock: boolean;
  preservesVerifiedKnowledge: boolean;
  metadata: CompatibilityMetadata;
}>;

export type CompatibilityPolicy = Readonly<{
  schemaVersion: typeof COMPATIBILITY_SCHEMA_VERSION;
  policyId: string;
  allowedDomains: readonly CompatibilityDomain[];
  blockedDomains: readonly CompatibilityDomain[];
  requireDryRun: boolean;
  requireLock: boolean;
  forbidSilentActiveExecutionMigration: boolean;
  protectVerifiedKnowledge: boolean;
  activeExecutionStatuses: readonly string[];
  lockExpiresInMs: number;
  maxStepsPerPlan: number;
  metadata: CompatibilityMetadata;
}>;

export type MigrationRequest = Readonly<{
  requestId: string;
  domain: CompatibilityDomain;
  resourceId: string;
  fromVersion: string;
  toVersion: string;
  timestamp: string;
  currentStatus?: string;
  activeExecution?: boolean;
  acknowledgedActiveExecution?: boolean;
  containsVerifiedKnowledge?: boolean;
  destructive?: boolean;
  metadata: CompatibilityMetadata;
}>;

export type MigrationPlan = Readonly<{
  schemaVersion: typeof COMPATIBILITY_SCHEMA_VERSION;
  planId: string;
  requestId: string;
  domain: CompatibilityDomain;
  resourceId: string;
  fromVersion: string;
  toVersion: string;
  status: MigrationPlanStatus;
  decision: MigrationDecision;
  reason: string;
  requiresApproval: boolean;
  requiresLock: boolean;
  dryRunRequired: boolean;
  steps: readonly MigrationStep[];
  createdAt: string;
  warnings: readonly CompatibilityWarning[];
  errors: readonly CompatibilityError[];
  metadata: CompatibilityMetadata;
}>;

export type MigrationChangePreview = Readonly<{
  domain: CompatibilityDomain;
  resourceId: string;
  fromVersion: string;
  toVersion: string;
  migrationId: string;
  destructive: boolean;
  safeSummary: string;
  metadata: CompatibilityMetadata;
}>;

export type MigrationDryRunReport = Readonly<{
  schemaVersion: typeof COMPATIBILITY_SCHEMA_VERSION;
  dryRunId: string;
  planId: string;
  status: MigrationDryRunStatus;
  checkedAt: string;
  changes: readonly MigrationChangePreview[];
  warnings: readonly CompatibilityWarning[];
  errors: readonly CompatibilityError[];
  metadata: CompatibilityMetadata;
}>;

export type MigrationLock = Readonly<{
  schemaVersion: typeof COMPATIBILITY_SCHEMA_VERSION;
  lockId: string;
  planId: string;
  domain: CompatibilityDomain;
  resourceId: string;
  status: MigrationLockStatus;
  acquiredBy: string;
  acquiredAt: string;
  expiresAt: string;
  releasedAt?: string;
  metadata: CompatibilityMetadata;
}>;

export type CompatibilityAuditEventType =
  | 'compatibility.migration.registered'
  | 'compatibility.migration.plan.created'
  | 'compatibility.migration.plan.blocked'
  | 'compatibility.migration.dry_run.completed'
  | 'compatibility.migration.lock.acquired'
  | 'compatibility.migration.lock.released'
  | 'compatibility.migration.cleared';

export type CompatibilityAuditEvent = Readonly<{
  eventId: string;
  requestId: string;
  sequence: number;
  eventType: CompatibilityAuditEventType;
  decision: MigrationDecision;
  timestamp: string;
  safeSummary: string;
  metadata: CompatibilityMetadata;
}>;

export type CompatibilityResult<TValue = unknown> = Readonly<{
  ok: boolean;
  value?: TValue;
  values: readonly TValue[];
  warnings: readonly CompatibilityWarning[];
  errors: readonly CompatibilityError[];
  auditEvents: readonly CompatibilityAuditEvent[];
  metadata: CompatibilityMetadata;
}>;

export const createCompatibilityError = (
  code: string,
  message: string,
  metadata: CompatibilityMetadata = Object.freeze({}),
  retryable = false,
): CompatibilityError => Object.freeze({
  code,
  message,
  retryable,
  severity: 'error',
  metadata: createCompatibilityMetadata(metadata),
});

export const createCompatibilityWarning = (
  code: string,
  message: string,
  metadata: CompatibilityMetadata = Object.freeze({}),
): CompatibilityWarning => Object.freeze({
  code,
  message,
  severity: 'warning',
  metadata: createCompatibilityMetadata(metadata),
});

const sanitizeSegment = (value: string): string => {
  const normalized = value.trim().toLowerCase().replace(/[^a-z0-9]+/gu, '.').replace(/^\.+|\.+$/gu, '');
  return normalized.length > 0 ? normalized : 'ref';
};

export const deterministicMigrationPlanId = (requestId: string): string =>
  `compatibility.migration.plan.${sanitizeSegment(requestId)}`;

export const deterministicMigrationDryRunId = (planId: string): string =>
  `compatibility.migration.dry_run.${sanitizeSegment(planId)}`;

export const deterministicMigrationLockId = (planId: string): string =>
  `compatibility.migration.lock.${sanitizeSegment(planId)}`;

export const deterministicCompatibilityAuditEventId = (requestId: string, sequence: number): string => {
  if (!Number.isInteger(sequence) || sequence < 0) throw new Error('sequence must be a non-negative integer');
  return `compatibility.audit.${sanitizeSegment(requestId)}.${sequence.toString().padStart(6, '0')}`;
};
