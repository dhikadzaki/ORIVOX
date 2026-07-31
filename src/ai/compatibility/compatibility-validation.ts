import {
  COMPATIBILITY_SCHEMA_VERSION,
  createCompatibilityError,
  isCompatibilityDomain,
  isCompatibilityMetadata,
  isMigrationRiskLevel,
  type CompatibilityError,
  type CompatibilityPolicy,
  type CompatibilityValidationResult,
  type MigrationDryRunReport,
  type MigrationLock,
  type MigrationPlan,
  type MigrationRequest,
  type MigrationStep,
} from './compatibility-models.js';

const ISO_TIMESTAMP_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const CONTROL_CHARACTER_PATTERN = /[\u0000-\u001f\u007f]/u;

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0 && !CONTROL_CHARACTER_PATTERN.test(value);

export const isStrictCompatibilityTimestamp = (value: unknown): value is string => {
  if (typeof value !== 'string' || !ISO_TIMESTAMP_PATTERN.test(value)) return false;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) && new Date(parsed).toISOString() === value;
};

const result = (errors: readonly CompatibilityError[] = Object.freeze([])): CompatibilityValidationResult => Object.freeze({
  valid: errors.length === 0,
  warnings: Object.freeze([]),
  errors: Object.freeze([...errors]),
});

const stringError = (errors: CompatibilityError[], field: string, code: string): void => {
  errors.push(createCompatibilityError(code, `${field} must be a non-empty string without control characters.`));
};

export const validateMigrationStep = (step: MigrationStep): CompatibilityValidationResult => {
  const errors: CompatibilityError[] = [];
  if (step.schemaVersion !== COMPATIBILITY_SCHEMA_VERSION) errors.push(createCompatibilityError('COMPATIBILITY_SCHEMA_VERSION_INVALID', 'Unsupported migration step schema version.'));
  if (!isNonEmptyString(step.migrationId)) stringError(errors, 'migrationId', 'MIGRATION_ID_INVALID');
  if (!isCompatibilityDomain(step.domain)) errors.push(createCompatibilityError('MIGRATION_DOMAIN_INVALID', 'Migration domain is invalid.'));
  if (!isNonEmptyString(step.fromVersion)) stringError(errors, 'fromVersion', 'MIGRATION_FROM_VERSION_INVALID');
  if (!isNonEmptyString(step.toVersion)) stringError(errors, 'toVersion', 'MIGRATION_TO_VERSION_INVALID');
  if (!isNonEmptyString(step.title)) stringError(errors, 'title', 'MIGRATION_TITLE_INVALID');
  if (!isNonEmptyString(step.description)) stringError(errors, 'description', 'MIGRATION_DESCRIPTION_INVALID');
  if (!isMigrationRiskLevel(step.riskLevel)) errors.push(createCompatibilityError('MIGRATION_RISK_INVALID', 'Migration risk level is invalid.'));
  if (typeof step.destructive !== 'boolean' || typeof step.requiresApproval !== 'boolean' || typeof step.requiresLock !== 'boolean' || typeof step.preservesVerifiedKnowledge !== 'boolean') errors.push(createCompatibilityError('MIGRATION_FLAGS_INVALID', 'Migration flags must be booleans.'));
  if (!isCompatibilityMetadata(step.metadata)) errors.push(createCompatibilityError('COMPATIBILITY_METADATA_INVALID', 'Migration metadata must be JSON-safe scalar metadata.'));
  return result(errors);
};

export const validateCompatibilityPolicy = (policy: CompatibilityPolicy): CompatibilityValidationResult => {
  const errors: CompatibilityError[] = [];
  if (policy.schemaVersion !== COMPATIBILITY_SCHEMA_VERSION) errors.push(createCompatibilityError('COMPATIBILITY_SCHEMA_VERSION_INVALID', 'Unsupported compatibility policy schema version.'));
  if (!isNonEmptyString(policy.policyId)) stringError(errors, 'policyId', 'COMPATIBILITY_POLICY_ID_INVALID');
  if (policy.allowedDomains.length === 0 || policy.allowedDomains.some((domain) => !isCompatibilityDomain(domain))) errors.push(createCompatibilityError('COMPATIBILITY_ALLOWED_DOMAINS_INVALID', 'allowedDomains must contain valid domains.'));
  if (policy.blockedDomains.some((domain) => !isCompatibilityDomain(domain))) errors.push(createCompatibilityError('COMPATIBILITY_BLOCKED_DOMAINS_INVALID', 'blockedDomains must contain valid domains.'));
  if (policy.allowedDomains.some((domain) => policy.blockedDomains.includes(domain))) errors.push(createCompatibilityError('COMPATIBILITY_DOMAIN_POLICY_CONFLICT', 'Domains cannot be both allowed and blocked.'));
  if (typeof policy.requireDryRun !== 'boolean' || typeof policy.requireLock !== 'boolean' || typeof policy.forbidSilentActiveExecutionMigration !== 'boolean' || typeof policy.protectVerifiedKnowledge !== 'boolean') errors.push(createCompatibilityError('COMPATIBILITY_POLICY_FLAGS_INVALID', 'Policy flags must be booleans.'));
  if (policy.activeExecutionStatuses.some((status) => !isNonEmptyString(status))) errors.push(createCompatibilityError('COMPATIBILITY_ACTIVE_STATUS_INVALID', 'activeExecutionStatuses must be non-empty strings.'));
  if (!Number.isInteger(policy.lockExpiresInMs) || policy.lockExpiresInMs < 1) errors.push(createCompatibilityError('COMPATIBILITY_LOCK_TTL_INVALID', 'lockExpiresInMs must be a positive integer.'));
  if (!Number.isInteger(policy.maxStepsPerPlan) || policy.maxStepsPerPlan < 1) errors.push(createCompatibilityError('COMPATIBILITY_MAX_STEPS_INVALID', 'maxStepsPerPlan must be a positive integer.'));
  if (!isCompatibilityMetadata(policy.metadata)) errors.push(createCompatibilityError('COMPATIBILITY_METADATA_INVALID', 'Policy metadata must be JSON-safe scalar metadata.'));
  return result(errors);
};

export const validateMigrationRequest = (request: MigrationRequest): CompatibilityValidationResult => {
  const errors: CompatibilityError[] = [];
  if (!isNonEmptyString(request.requestId)) stringError(errors, 'requestId', 'MIGRATION_REQUEST_ID_INVALID');
  if (!isCompatibilityDomain(request.domain)) errors.push(createCompatibilityError('MIGRATION_DOMAIN_INVALID', 'Migration domain is invalid.'));
  if (!isNonEmptyString(request.resourceId)) stringError(errors, 'resourceId', 'MIGRATION_RESOURCE_ID_INVALID');
  if (!isNonEmptyString(request.fromVersion)) stringError(errors, 'fromVersion', 'MIGRATION_FROM_VERSION_INVALID');
  if (!isNonEmptyString(request.toVersion)) stringError(errors, 'toVersion', 'MIGRATION_TO_VERSION_INVALID');
  if (!isStrictCompatibilityTimestamp(request.timestamp)) errors.push(createCompatibilityError('MIGRATION_TIMESTAMP_INVALID', 'timestamp must be a canonical ISO timestamp.'));
  if (request.currentStatus !== undefined && !isNonEmptyString(request.currentStatus)) stringError(errors, 'currentStatus', 'MIGRATION_STATUS_INVALID');
  for (const [field, value] of Object.entries({ activeExecution: request.activeExecution, acknowledgedActiveExecution: request.acknowledgedActiveExecution, containsVerifiedKnowledge: request.containsVerifiedKnowledge, destructive: request.destructive })) {
    if (value !== undefined && typeof value !== 'boolean') errors.push(createCompatibilityError('MIGRATION_BOOLEAN_FIELD_INVALID', `${field} must be a boolean.`));
  }
  if (!isCompatibilityMetadata(request.metadata)) errors.push(createCompatibilityError('COMPATIBILITY_METADATA_INVALID', 'Request metadata must be JSON-safe scalar metadata.'));
  return result(errors);
};

export const validateMigrationPlan = (plan: MigrationPlan): CompatibilityValidationResult => {
  const errors: CompatibilityError[] = [];
  if (plan.schemaVersion !== COMPATIBILITY_SCHEMA_VERSION) errors.push(createCompatibilityError('COMPATIBILITY_SCHEMA_VERSION_INVALID', 'Unsupported migration plan schema version.'));
  if (!isNonEmptyString(plan.planId)) stringError(errors, 'planId', 'MIGRATION_PLAN_ID_INVALID');
  if (!isNonEmptyString(plan.requestId)) stringError(errors, 'requestId', 'MIGRATION_REQUEST_ID_INVALID');
  if (!isCompatibilityDomain(plan.domain)) errors.push(createCompatibilityError('MIGRATION_DOMAIN_INVALID', 'Migration domain is invalid.'));
  if (!['planned', 'blocked', 'noop'].includes(plan.status)) errors.push(createCompatibilityError('MIGRATION_PLAN_STATUS_INVALID', 'Migration plan status is invalid.'));
  if (!['allow', 'deny', 'noop'].includes(plan.decision)) errors.push(createCompatibilityError('MIGRATION_PLAN_DECISION_INVALID', 'Migration plan decision is invalid.'));
  if (!isStrictCompatibilityTimestamp(plan.createdAt)) errors.push(createCompatibilityError('MIGRATION_TIMESTAMP_INVALID', 'createdAt must be a canonical ISO timestamp.'));
  for (const step of plan.steps) errors.push(...validateMigrationStep(step).errors);
  if (!isCompatibilityMetadata(plan.metadata)) errors.push(createCompatibilityError('COMPATIBILITY_METADATA_INVALID', 'Plan metadata must be JSON-safe scalar metadata.'));
  return result(errors);
};

export const validateMigrationDryRunReport = (report: MigrationDryRunReport): CompatibilityValidationResult => {
  const errors: CompatibilityError[] = [];
  if (report.schemaVersion !== COMPATIBILITY_SCHEMA_VERSION) errors.push(createCompatibilityError('COMPATIBILITY_SCHEMA_VERSION_INVALID', 'Unsupported dry-run schema version.'));
  if (!isNonEmptyString(report.dryRunId)) stringError(errors, 'dryRunId', 'MIGRATION_DRY_RUN_ID_INVALID');
  if (!isNonEmptyString(report.planId)) stringError(errors, 'planId', 'MIGRATION_PLAN_ID_INVALID');
  if (!['passed', 'failed'].includes(report.status)) errors.push(createCompatibilityError('MIGRATION_DRY_RUN_STATUS_INVALID', 'Dry-run status is invalid.'));
  if (!isStrictCompatibilityTimestamp(report.checkedAt)) errors.push(createCompatibilityError('MIGRATION_TIMESTAMP_INVALID', 'checkedAt must be canonical ISO.'));
  for (const change of report.changes) {
    if (!isCompatibilityDomain(change.domain)) errors.push(createCompatibilityError('MIGRATION_DOMAIN_INVALID', 'Change domain is invalid.'));
    if (!isNonEmptyString(change.resourceId) || !isNonEmptyString(change.fromVersion) || !isNonEmptyString(change.toVersion) || !isNonEmptyString(change.migrationId) || !isNonEmptyString(change.safeSummary)) errors.push(createCompatibilityError('MIGRATION_CHANGE_INVALID', 'Change preview is incomplete.'));
    if (!isCompatibilityMetadata(change.metadata)) errors.push(createCompatibilityError('COMPATIBILITY_METADATA_INVALID', 'Change metadata must be JSON-safe scalar metadata.'));
  }
  if (!isCompatibilityMetadata(report.metadata)) errors.push(createCompatibilityError('COMPATIBILITY_METADATA_INVALID', 'Dry-run metadata must be JSON-safe scalar metadata.'));
  return result(errors);
};

export const validateMigrationLock = (lock: MigrationLock): CompatibilityValidationResult => {
  const errors: CompatibilityError[] = [];
  if (lock.schemaVersion !== COMPATIBILITY_SCHEMA_VERSION) errors.push(createCompatibilityError('COMPATIBILITY_SCHEMA_VERSION_INVALID', 'Unsupported migration lock schema version.'));
  if (!isNonEmptyString(lock.lockId)) stringError(errors, 'lockId', 'MIGRATION_LOCK_ID_INVALID');
  if (!isNonEmptyString(lock.planId)) stringError(errors, 'planId', 'MIGRATION_PLAN_ID_INVALID');
  if (!isCompatibilityDomain(lock.domain)) errors.push(createCompatibilityError('MIGRATION_DOMAIN_INVALID', 'Lock domain is invalid.'));
  if (!['active', 'released', 'expired'].includes(lock.status)) errors.push(createCompatibilityError('MIGRATION_LOCK_STATUS_INVALID', 'Migration lock status is invalid.'));
  if (!isNonEmptyString(lock.acquiredBy)) stringError(errors, 'acquiredBy', 'MIGRATION_LOCK_OWNER_INVALID');
  if (!isStrictCompatibilityTimestamp(lock.acquiredAt) || !isStrictCompatibilityTimestamp(lock.expiresAt)) errors.push(createCompatibilityError('MIGRATION_TIMESTAMP_INVALID', 'Lock timestamps must be canonical ISO.'));
  if (lock.releasedAt !== undefined && !isStrictCompatibilityTimestamp(lock.releasedAt)) errors.push(createCompatibilityError('MIGRATION_TIMESTAMP_INVALID', 'releasedAt must be canonical ISO.'));
  if (!isCompatibilityMetadata(lock.metadata)) errors.push(createCompatibilityError('COMPATIBILITY_METADATA_INVALID', 'Lock metadata must be JSON-safe scalar metadata.'));
  return result(errors);
};
