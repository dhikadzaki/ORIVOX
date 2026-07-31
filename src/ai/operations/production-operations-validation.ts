import { isDurableExecutionStatus } from '../durable-execution/index.js';
import {
  PRODUCTION_OPERATIONS_SCHEMA_VERSION,
  createProductionOperationsError,
  isOperationsBackupSchedule,
  isOperationsBackupScope,
  isOperationsComponentKind,
  isOperationsDisasterRecoveryTestStatus,
  isOperationsHealthStatus,
  isOperationsRunbookOperation,
  isOperationsRunbookStatus,
  isOperationsSeverity,
  isOperationsShutdownStrategy,
  isProductionOperationsMetadata,
  type OperationsAlertRecord,
  type OperationsAlertRequest,
  type OperationsBackupPlan,
  type OperationsBackupPlanRequest,
  type OperationsDegradedModeRecord,
  type OperationsDegradedModeRequest,
  type OperationsDisasterRecoveryTest,
  type OperationsExecutionRef,
  type OperationsGracefulShutdownRequest,
  type OperationsHealthSignal,
  type OperationsIncidentRecord,
  type OperationsIncidentRequest,
  type OperationsRestorePlan,
  type OperationsRestorePlanRequest,
  type OperationsRunbook,
  type OperationsRunbookStep,
  type OperationsStartupRecoveryRequest,
  type ProductionOperationsError,
  type ProductionOperationsValidationResult,
} from './production-operations-models.js';
import type { ProductionOperationsPolicy } from './production-operations-policy.js';

const ISO_TIMESTAMP_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const CONTROL_CHARACTER_PATTERN = /[\u0000-\u001f\u007f]/u;
const UNSAFE_OPERATION_PATTERN = /secret|credential|password|token|raw[-_ ]?prompt|system[-_ ]?prompt|chain[-_ ]?of[-_ ]?thought|rm\s+-rf|sudo/u;

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0 && !CONTROL_CHARACTER_PATTERN.test(value);

export const isStrictOperationsTimestamp = (value: unknown): value is string => {
  if (typeof value !== 'string' || !ISO_TIMESTAMP_PATTERN.test(value)) return false;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) && new Date(parsed).toISOString() === value;
};

const result = (errors: readonly ProductionOperationsError[] = Object.freeze([])): ProductionOperationsValidationResult => Object.freeze({
  valid: errors.length === 0,
  warnings: Object.freeze([]),
  errors: Object.freeze([...errors]),
});

const stringError = (errors: ProductionOperationsError[], field: string, code: string): void => {
  errors.push(createProductionOperationsError(code, `${field} must be a non-empty string without control characters.`));
};

const uniqueStrings = (values: readonly string[]): boolean => new Set(values).size === values.length;

const containsUnsafeOperationalText = (value: unknown): boolean => {
  if (typeof value === 'string') return UNSAFE_OPERATION_PATTERN.test(value.toLowerCase());
  if (Array.isArray(value)) return value.some(containsUnsafeOperationalText);
  if (value !== null && typeof value === 'object') {
    return Object.entries(value as Readonly<Record<string, unknown>>).some(([key, nested]) =>
      UNSAFE_OPERATION_PATTERN.test(key.toLowerCase()) || containsUnsafeOperationalText(nested),
    );
  }
  return false;
};

const validateSourceRefs = (
  refs: readonly string[],
  policy: ProductionOperationsPolicy,
  errors: ProductionOperationsError[],
  code: string,
): void => {
  if (!Array.isArray(refs) || refs.length > policy.maxSourceRefs || refs.some((ref) => !isNonEmptyString(ref)) || !uniqueStrings(refs)) {
    errors.push(createProductionOperationsError(code, 'Source references must be unique non-empty strings within policy limits.'));
  }
};

export const validateProductionOperationsPolicy = (policy: ProductionOperationsPolicy): ProductionOperationsValidationResult => {
  const errors: ProductionOperationsError[] = [];
  if (policy.schemaVersion !== PRODUCTION_OPERATIONS_SCHEMA_VERSION) errors.push(createProductionOperationsError('OPERATIONS_SCHEMA_VERSION_INVALID', 'Unsupported production operations schema version.'));
  if (!isNonEmptyString(policy.policyId)) stringError(errors, 'policyId', 'OPERATIONS_POLICY_ID_INVALID');
  if (policy.allowedComponentKinds.length === 0 || policy.allowedComponentKinds.some((kind) => !isOperationsComponentKind(kind)) || !uniqueStrings(policy.allowedComponentKinds)) errors.push(createProductionOperationsError('OPERATIONS_COMPONENT_KIND_INVALID', 'allowedComponentKinds must contain unique valid component kinds.'));
  if (policy.requireCheckpointBeforeShutdown !== true || policy.requireStartupRecoveryPlan !== true || policy.requireRunbookForCriticalAlerts !== true || policy.requireRestoreDryRun !== true) errors.push(createProductionOperationsError('OPERATIONS_POLICY_SAFETY_INVALID', 'Production operations safety policy flags must remain enabled.'));
  if (!Number.isInteger(policy.maxActiveDegradedModes) || policy.maxActiveDegradedModes < 1) errors.push(createProductionOperationsError('OPERATIONS_DEGRADED_MODE_LIMIT_INVALID', 'maxActiveDegradedModes must be a positive integer.'));
  if (!Number.isInteger(policy.maxSourceRefs) || policy.maxSourceRefs < 1) errors.push(createProductionOperationsError('OPERATIONS_SOURCE_REF_LIMIT_INVALID', 'maxSourceRefs must be a positive integer.'));
  if (!Number.isInteger(policy.maxRunbookSteps) || policy.maxRunbookSteps < 1) errors.push(createProductionOperationsError('OPERATIONS_RUNBOOK_STEP_LIMIT_INVALID', 'maxRunbookSteps must be a positive integer.'));
  if (!Number.isInteger(policy.maxRecoveryActions) || policy.maxRecoveryActions < 1) errors.push(createProductionOperationsError('OPERATIONS_RECOVERY_ACTION_LIMIT_INVALID', 'maxRecoveryActions must be a positive integer.'));
  if (!isProductionOperationsMetadata(policy.metadata)) errors.push(createProductionOperationsError('OPERATIONS_METADATA_INVALID', 'Policy metadata must be JSON-safe scalar metadata.'));
  return result(errors);
};

export const validateOperationsHealthSignal = (
  signal: OperationsHealthSignal,
  policy: ProductionOperationsPolicy,
): ProductionOperationsValidationResult => {
  const errors: ProductionOperationsError[] = [];
  if (signal.schemaVersion !== PRODUCTION_OPERATIONS_SCHEMA_VERSION) errors.push(createProductionOperationsError('OPERATIONS_SCHEMA_VERSION_INVALID', 'Unsupported health signal schema version.'));
  if (!isNonEmptyString(signal.signalId)) stringError(errors, 'signalId', 'OPERATIONS_SIGNAL_ID_INVALID');
  if (!isNonEmptyString(signal.componentId)) stringError(errors, 'componentId', 'OPERATIONS_COMPONENT_ID_INVALID');
  if (!isOperationsComponentKind(signal.componentKind) || !policy.allowedComponentKinds.includes(signal.componentKind)) errors.push(createProductionOperationsError('OPERATIONS_COMPONENT_KIND_INVALID', 'Component kind is not allowed.'));
  if (!isOperationsHealthStatus(signal.status)) errors.push(createProductionOperationsError('OPERATIONS_HEALTH_STATUS_INVALID', 'Health status is invalid.'));
  if (!isOperationsSeverity(signal.severity)) errors.push(createProductionOperationsError('OPERATIONS_SEVERITY_INVALID', 'Severity is invalid.'));
  if (!isStrictOperationsTimestamp(signal.observedAt)) errors.push(createProductionOperationsError('OPERATIONS_TIMESTAMP_INVALID', 'observedAt must be canonical ISO.'));
  if (!isNonEmptyString(signal.safeSummary)) stringError(errors, 'safeSummary', 'OPERATIONS_SUMMARY_INVALID');
  validateSourceRefs(signal.sourceRefs, policy, errors, 'OPERATIONS_SOURCE_REFS_INVALID');
  if (!isProductionOperationsMetadata(signal.metadata)) errors.push(createProductionOperationsError('OPERATIONS_METADATA_INVALID', 'Health metadata must be JSON-safe scalar metadata.'));
  if (containsUnsafeOperationalText([signal.safeSummary, signal.metadata])) errors.push(createProductionOperationsError('OPERATIONS_UNSAFE_TEXT', 'Health signal contains unsafe operational text.'));
  return result(errors);
};

export const validateOperationsDegradedModeRequest = (
  request: OperationsDegradedModeRequest,
  policy: ProductionOperationsPolicy,
): ProductionOperationsValidationResult => {
  const errors: ProductionOperationsError[] = [];
  if (!isNonEmptyString(request.modeId)) stringError(errors, 'modeId', 'OPERATIONS_DEGRADED_MODE_ID_INVALID');
  if (!isNonEmptyString(request.componentId)) stringError(errors, 'componentId', 'OPERATIONS_COMPONENT_ID_INVALID');
  if (!isNonEmptyString(request.reason)) stringError(errors, 'reason', 'OPERATIONS_REASON_INVALID');
  if (!isOperationsSeverity(request.severity)) errors.push(createProductionOperationsError('OPERATIONS_SEVERITY_INVALID', 'Severity is invalid.'));
  if (!isStrictOperationsTimestamp(request.startedAt)) errors.push(createProductionOperationsError('OPERATIONS_TIMESTAMP_INVALID', 'startedAt must be canonical ISO.'));
  if (!Array.isArray(request.disabledOperations) || request.disabledOperations.length === 0 || request.disabledOperations.some((operation) => !isOperationsRunbookOperation(operation)) || !uniqueStrings(request.disabledOperations)) errors.push(createProductionOperationsError('OPERATIONS_DISABLED_OPERATION_INVALID', 'disabledOperations must contain unique implemented operations.'));
  validateSourceRefs(request.requiredRunbookIds, policy, errors, 'OPERATIONS_RUNBOOK_REFS_INVALID');
  if (!isProductionOperationsMetadata(request.metadata)) errors.push(createProductionOperationsError('OPERATIONS_METADATA_INVALID', 'Degraded mode metadata must be JSON-safe scalar metadata.'));
  if (containsUnsafeOperationalText([request.reason, request.metadata])) errors.push(createProductionOperationsError('OPERATIONS_UNSAFE_TEXT', 'Degraded mode contains unsafe operational text.'));
  return result(errors);
};

export const validateOperationsDegradedModeRecord = (
  record: OperationsDegradedModeRecord,
  policy: ProductionOperationsPolicy,
): ProductionOperationsValidationResult => {
  const errors = validateOperationsDegradedModeRequest(record, policy).errors.slice();
  if (record.schemaVersion !== PRODUCTION_OPERATIONS_SCHEMA_VERSION) errors.push(createProductionOperationsError('OPERATIONS_SCHEMA_VERSION_INVALID', 'Unsupported degraded mode schema version.'));
  if (record.status !== 'active' && record.status !== 'resolved') errors.push(createProductionOperationsError('OPERATIONS_DEGRADED_STATUS_INVALID', 'Degraded mode status is invalid.'));
  if (record.resolvedAt !== undefined && !isStrictOperationsTimestamp(record.resolvedAt)) errors.push(createProductionOperationsError('OPERATIONS_TIMESTAMP_INVALID', 'resolvedAt must be canonical ISO.'));
  return result(errors);
};

export const validateOperationsExecutionRef = (ref: OperationsExecutionRef): ProductionOperationsValidationResult => {
  const errors: ProductionOperationsError[] = [];
  if (!isNonEmptyString(ref.executionId)) stringError(errors, 'executionId', 'OPERATIONS_EXECUTION_ID_INVALID');
  if (!isDurableExecutionStatus(ref.status)) errors.push(createProductionOperationsError('OPERATIONS_EXECUTION_STATUS_INVALID', 'Execution status is invalid.'));
  if (!isStrictOperationsTimestamp(ref.updatedAt)) errors.push(createProductionOperationsError('OPERATIONS_TIMESTAMP_INVALID', 'updatedAt must be canonical ISO.'));
  if (ref.checkpointId !== undefined && !isNonEmptyString(ref.checkpointId)) stringError(errors, 'checkpointId', 'OPERATIONS_CHECKPOINT_ID_INVALID');
  if (!isProductionOperationsMetadata(ref.metadata)) errors.push(createProductionOperationsError('OPERATIONS_METADATA_INVALID', 'Execution ref metadata must be JSON-safe scalar metadata.'));
  return result(errors);
};

export const validateOperationsGracefulShutdownRequest = (
  request: OperationsGracefulShutdownRequest,
): ProductionOperationsValidationResult => {
  const errors: ProductionOperationsError[] = [];
  if (!isNonEmptyString(request.requestId)) stringError(errors, 'requestId', 'OPERATIONS_REQUEST_ID_INVALID');
  if (!isNonEmptyString(request.reason)) stringError(errors, 'reason', 'OPERATIONS_REASON_INVALID');
  if (!isStrictOperationsTimestamp(request.requestedAt)) errors.push(createProductionOperationsError('OPERATIONS_TIMESTAMP_INVALID', 'requestedAt must be canonical ISO.'));
  if (!isOperationsShutdownStrategy(request.strategy)) errors.push(createProductionOperationsError('OPERATIONS_SHUTDOWN_STRATEGY_INVALID', 'Shutdown strategy is invalid.'));
  if (request.requiredCheckpoint !== true || request.stopAcceptingNewWork !== true) errors.push(createProductionOperationsError('OPERATIONS_SHUTDOWN_SAFETY_INVALID', 'Shutdown must require checkpoints and stop accepting new work first.'));
  if (!Array.isArray(request.activeExecutions)) errors.push(createProductionOperationsError('OPERATIONS_EXECUTIONS_INVALID', 'activeExecutions must be an array.'));
  for (const ref of request.activeExecutions) errors.push(...validateOperationsExecutionRef(ref).errors);
  if (!isProductionOperationsMetadata(request.metadata)) errors.push(createProductionOperationsError('OPERATIONS_METADATA_INVALID', 'Shutdown request metadata must be JSON-safe scalar metadata.'));
  if (containsUnsafeOperationalText([request.reason, request.metadata])) errors.push(createProductionOperationsError('OPERATIONS_UNSAFE_TEXT', 'Shutdown request contains unsafe operational text.'));
  return result(errors);
};

export const validateOperationsStartupRecoveryRequest = (
  request: OperationsStartupRecoveryRequest,
  policy: ProductionOperationsPolicy,
): ProductionOperationsValidationResult => {
  const errors: ProductionOperationsError[] = [];
  if (!isNonEmptyString(request.requestId)) stringError(errors, 'requestId', 'OPERATIONS_REQUEST_ID_INVALID');
  if (!isStrictOperationsTimestamp(request.observedAt)) errors.push(createProductionOperationsError('OPERATIONS_TIMESTAMP_INVALID', 'observedAt must be canonical ISO.'));
  if (!Array.isArray(request.executions)) errors.push(createProductionOperationsError('OPERATIONS_EXECUTIONS_INVALID', 'executions must be an array.'));
  for (const ref of request.executions) errors.push(...validateOperationsExecutionRef(ref).errors);
  if (request.executions.length > policy.maxRecoveryActions) errors.push(createProductionOperationsError('OPERATIONS_RECOVERY_ACTION_LIMIT_EXCEEDED', 'Recovery request exceeds maxRecoveryActions.'));
  validateSourceRefs(request.startupMarkerRefs, policy, errors, 'OPERATIONS_STARTUP_MARKERS_INVALID');
  if (!isProductionOperationsMetadata(request.metadata)) errors.push(createProductionOperationsError('OPERATIONS_METADATA_INVALID', 'Startup recovery metadata must be JSON-safe scalar metadata.'));
  return result(errors);
};

export const validateOperationsAlertRequest = (
  request: OperationsAlertRequest,
  policy: ProductionOperationsPolicy,
): ProductionOperationsValidationResult => {
  const errors: ProductionOperationsError[] = [];
  if (!isNonEmptyString(request.alertId)) stringError(errors, 'alertId', 'OPERATIONS_ALERT_ID_INVALID');
  if (!isNonEmptyString(request.signalId)) stringError(errors, 'signalId', 'OPERATIONS_SIGNAL_ID_INVALID');
  if (!isNonEmptyString(request.componentId)) stringError(errors, 'componentId', 'OPERATIONS_COMPONENT_ID_INVALID');
  if (!isOperationsSeverity(request.severity)) errors.push(createProductionOperationsError('OPERATIONS_SEVERITY_INVALID', 'Severity is invalid.'));
  if (!isNonEmptyString(request.safeSummary)) stringError(errors, 'safeSummary', 'OPERATIONS_SUMMARY_INVALID');
  if (!isStrictOperationsTimestamp(request.triggeredAt)) errors.push(createProductionOperationsError('OPERATIONS_TIMESTAMP_INVALID', 'triggeredAt must be canonical ISO.'));
  if (request.runbookId !== undefined && !isNonEmptyString(request.runbookId)) stringError(errors, 'runbookId', 'OPERATIONS_RUNBOOK_ID_INVALID');
  if (policy.requireRunbookForCriticalAlerts && request.severity === 'critical' && request.runbookId === undefined) errors.push(createProductionOperationsError('OPERATIONS_CRITICAL_RUNBOOK_REQUIRED', 'Critical alerts require a runbook.'));
  if (!isProductionOperationsMetadata(request.metadata)) errors.push(createProductionOperationsError('OPERATIONS_METADATA_INVALID', 'Alert metadata must be JSON-safe scalar metadata.'));
  if (containsUnsafeOperationalText([request.safeSummary, request.metadata])) errors.push(createProductionOperationsError('OPERATIONS_UNSAFE_TEXT', 'Alert contains unsafe operational text.'));
  return result(errors);
};

export const validateOperationsAlertRecord = (
  record: OperationsAlertRecord,
  policy: ProductionOperationsPolicy,
): ProductionOperationsValidationResult => {
  const errors = validateOperationsAlertRequest(record, policy).errors.slice();
  if (record.schemaVersion !== PRODUCTION_OPERATIONS_SCHEMA_VERSION) errors.push(createProductionOperationsError('OPERATIONS_SCHEMA_VERSION_INVALID', 'Unsupported alert schema version.'));
  if (!['open', 'acknowledged', 'resolved'].includes(record.status)) errors.push(createProductionOperationsError('OPERATIONS_ALERT_STATUS_INVALID', 'Alert status is invalid.'));
  if (record.acknowledgedAt !== undefined && !isStrictOperationsTimestamp(record.acknowledgedAt)) errors.push(createProductionOperationsError('OPERATIONS_TIMESTAMP_INVALID', 'acknowledgedAt must be canonical ISO.'));
  if (record.acknowledgedBy !== undefined && !isNonEmptyString(record.acknowledgedBy)) stringError(errors, 'acknowledgedBy', 'OPERATIONS_ALERT_ACK_BY_INVALID');
  if (record.resolvedAt !== undefined && !isStrictOperationsTimestamp(record.resolvedAt)) errors.push(createProductionOperationsError('OPERATIONS_TIMESTAMP_INVALID', 'resolvedAt must be canonical ISO.'));
  return result(errors);
};

export const validateOperationsIncidentRequest = (
  request: OperationsIncidentRequest,
  policy: ProductionOperationsPolicy,
): ProductionOperationsValidationResult => {
  const errors: ProductionOperationsError[] = [];
  if (!isNonEmptyString(request.incidentId)) stringError(errors, 'incidentId', 'OPERATIONS_INCIDENT_ID_INVALID');
  if (!isNonEmptyString(request.title)) stringError(errors, 'title', 'OPERATIONS_INCIDENT_TITLE_INVALID');
  if (!isOperationsSeverity(request.severity)) errors.push(createProductionOperationsError('OPERATIONS_SEVERITY_INVALID', 'Severity is invalid.'));
  if (!isStrictOperationsTimestamp(request.openedAt)) errors.push(createProductionOperationsError('OPERATIONS_TIMESTAMP_INVALID', 'openedAt must be canonical ISO.'));
  validateSourceRefs(request.relatedAlertIds, policy, errors, 'OPERATIONS_RELATED_ALERTS_INVALID');
  if (request.relatedAlertIds.length === 0) errors.push(createProductionOperationsError('OPERATIONS_RELATED_ALERT_REQUIRED', 'Incidents require at least one related alert.'));
  if (!isNonEmptyString(request.safeSummary)) stringError(errors, 'safeSummary', 'OPERATIONS_SUMMARY_INVALID');
  if (request.runbookId !== undefined && !isNonEmptyString(request.runbookId)) stringError(errors, 'runbookId', 'OPERATIONS_RUNBOOK_ID_INVALID');
  if (policy.requireRunbookForCriticalAlerts && request.severity === 'critical' && request.runbookId === undefined) errors.push(createProductionOperationsError('OPERATIONS_CRITICAL_RUNBOOK_REQUIRED', 'Critical incidents require a runbook.'));
  if (!isProductionOperationsMetadata(request.metadata)) errors.push(createProductionOperationsError('OPERATIONS_METADATA_INVALID', 'Incident metadata must be JSON-safe scalar metadata.'));
  if (containsUnsafeOperationalText([request.title, request.safeSummary, request.metadata])) errors.push(createProductionOperationsError('OPERATIONS_UNSAFE_TEXT', 'Incident contains unsafe operational text.'));
  return result(errors);
};

export const validateOperationsIncidentRecord = (
  record: OperationsIncidentRecord,
  policy: ProductionOperationsPolicy,
): ProductionOperationsValidationResult => {
  const errors = validateOperationsIncidentRequest(record, policy).errors.slice();
  if (record.schemaVersion !== PRODUCTION_OPERATIONS_SCHEMA_VERSION) errors.push(createProductionOperationsError('OPERATIONS_SCHEMA_VERSION_INVALID', 'Unsupported incident schema version.'));
  if (!['open', 'mitigating', 'resolved'].includes(record.status)) errors.push(createProductionOperationsError('OPERATIONS_INCIDENT_STATUS_INVALID', 'Incident status is invalid.'));
  if (record.resolvedAt !== undefined && !isStrictOperationsTimestamp(record.resolvedAt)) errors.push(createProductionOperationsError('OPERATIONS_TIMESTAMP_INVALID', 'resolvedAt must be canonical ISO.'));
  if (record.resolutionSummary !== undefined && !isNonEmptyString(record.resolutionSummary)) stringError(errors, 'resolutionSummary', 'OPERATIONS_RESOLUTION_SUMMARY_INVALID');
  return result(errors);
};

export const validateOperationsBackupPlanRequest = (
  request: OperationsBackupPlanRequest,
): ProductionOperationsValidationResult => {
  const errors: ProductionOperationsError[] = [];
  if (!isNonEmptyString(request.planId)) stringError(errors, 'planId', 'OPERATIONS_BACKUP_PLAN_ID_INVALID');
  if (!isNonEmptyString(request.resourceId)) stringError(errors, 'resourceId', 'OPERATIONS_RESOURCE_ID_INVALID');
  if (!isOperationsBackupScope(request.scope)) errors.push(createProductionOperationsError('OPERATIONS_BACKUP_SCOPE_INVALID', 'Backup scope is invalid.'));
  if (!isOperationsBackupSchedule(request.schedule)) errors.push(createProductionOperationsError('OPERATIONS_BACKUP_SCHEDULE_INVALID', 'Backup schedule is invalid.'));
  if (!Number.isInteger(request.retentionDays) || request.retentionDays < 1) errors.push(createProductionOperationsError('OPERATIONS_BACKUP_RETENTION_INVALID', 'retentionDays must be a positive integer.'));
  if (!isNonEmptyString(request.storageRef)) stringError(errors, 'storageRef', 'OPERATIONS_STORAGE_REF_INVALID');
  if (!isStrictOperationsTimestamp(request.createdAt)) errors.push(createProductionOperationsError('OPERATIONS_TIMESTAMP_INVALID', 'createdAt must be canonical ISO.'));
  if (!isProductionOperationsMetadata(request.metadata)) errors.push(createProductionOperationsError('OPERATIONS_METADATA_INVALID', 'Backup metadata must be JSON-safe scalar metadata.'));
  if (containsUnsafeOperationalText([request.storageRef, request.metadata])) errors.push(createProductionOperationsError('OPERATIONS_UNSAFE_TEXT', 'Backup plan contains unsafe operational text.'));
  return result(errors);
};

export const validateOperationsBackupPlan = (plan: OperationsBackupPlan): ProductionOperationsValidationResult => {
  const errors = validateOperationsBackupPlanRequest(plan).errors.slice();
  if (plan.schemaVersion !== PRODUCTION_OPERATIONS_SCHEMA_VERSION) errors.push(createProductionOperationsError('OPERATIONS_SCHEMA_VERSION_INVALID', 'Unsupported backup plan schema version.'));
  if (!['planned', 'verified', 'blocked'].includes(plan.status)) errors.push(createProductionOperationsError('OPERATIONS_BACKUP_STATUS_INVALID', 'Backup plan status is invalid.'));
  return result(errors);
};

export const validateOperationsRestorePlanRequest = (
  request: OperationsRestorePlanRequest,
  policy: ProductionOperationsPolicy,
): ProductionOperationsValidationResult => {
  const errors: ProductionOperationsError[] = [];
  if (!isNonEmptyString(request.planId)) stringError(errors, 'planId', 'OPERATIONS_RESTORE_PLAN_ID_INVALID');
  if (!isNonEmptyString(request.backupPlanId)) stringError(errors, 'backupPlanId', 'OPERATIONS_BACKUP_PLAN_ID_INVALID');
  if (!isNonEmptyString(request.targetResourceId)) stringError(errors, 'targetResourceId', 'OPERATIONS_RESOURCE_ID_INVALID');
  if (!isStrictOperationsTimestamp(request.requestedAt)) errors.push(createProductionOperationsError('OPERATIONS_TIMESTAMP_INVALID', 'requestedAt must be canonical ISO.'));
  if (policy.requireRestoreDryRun && request.dryRunRequired !== true) errors.push(createProductionOperationsError('OPERATIONS_RESTORE_DRY_RUN_REQUIRED', 'Restore plans must require dry-run.'));
  if (!isProductionOperationsMetadata(request.metadata)) errors.push(createProductionOperationsError('OPERATIONS_METADATA_INVALID', 'Restore metadata must be JSON-safe scalar metadata.'));
  return result(errors);
};

export const validateOperationsRestorePlan = (
  plan: OperationsRestorePlan,
  policy: ProductionOperationsPolicy,
): ProductionOperationsValidationResult => {
  const errors = validateOperationsRestorePlanRequest(plan, policy).errors.slice();
  if (plan.schemaVersion !== PRODUCTION_OPERATIONS_SCHEMA_VERSION) errors.push(createProductionOperationsError('OPERATIONS_SCHEMA_VERSION_INVALID', 'Unsupported restore plan schema version.'));
  if (!['planned', 'verified', 'blocked'].includes(plan.status)) errors.push(createProductionOperationsError('OPERATIONS_RESTORE_STATUS_INVALID', 'Restore plan status is invalid.'));
  return result(errors);
};

export const validateOperationsDisasterRecoveryTest = (
  test: OperationsDisasterRecoveryTest,
  policy: ProductionOperationsPolicy,
): ProductionOperationsValidationResult => {
  const errors: ProductionOperationsError[] = [];
  if (test.schemaVersion !== PRODUCTION_OPERATIONS_SCHEMA_VERSION) errors.push(createProductionOperationsError('OPERATIONS_SCHEMA_VERSION_INVALID', 'Unsupported DR test schema version.'));
  if (!isNonEmptyString(test.testId)) stringError(errors, 'testId', 'OPERATIONS_DR_TEST_ID_INVALID');
  if (!isNonEmptyString(test.backupPlanId)) stringError(errors, 'backupPlanId', 'OPERATIONS_BACKUP_PLAN_ID_INVALID');
  if (!isNonEmptyString(test.restorePlanId)) stringError(errors, 'restorePlanId', 'OPERATIONS_RESTORE_PLAN_ID_INVALID');
  if (!isOperationsDisasterRecoveryTestStatus(test.status)) errors.push(createProductionOperationsError('OPERATIONS_DR_TEST_STATUS_INVALID', 'DR test status is invalid.'));
  if (!isNonEmptyString(test.scenario)) stringError(errors, 'scenario', 'OPERATIONS_DR_TEST_SCENARIO_INVALID');
  if (!isStrictOperationsTimestamp(test.testedAt)) errors.push(createProductionOperationsError('OPERATIONS_TIMESTAMP_INVALID', 'testedAt must be canonical ISO.'));
  if (!isNonEmptyString(test.safeSummary)) stringError(errors, 'safeSummary', 'OPERATIONS_SUMMARY_INVALID');
  validateSourceRefs(test.evidenceRefs, policy, errors, 'OPERATIONS_EVIDENCE_REFS_INVALID');
  if (test.status === 'passed' && test.evidenceRefs.length === 0) errors.push(createProductionOperationsError('OPERATIONS_DR_TEST_EVIDENCE_REQUIRED', 'Passed DR tests require evidence references.'));
  if (!isProductionOperationsMetadata(test.metadata)) errors.push(createProductionOperationsError('OPERATIONS_METADATA_INVALID', 'DR test metadata must be JSON-safe scalar metadata.'));
  if (containsUnsafeOperationalText([test.scenario, test.safeSummary, test.metadata])) errors.push(createProductionOperationsError('OPERATIONS_UNSAFE_TEXT', 'DR test contains unsafe operational text.'));
  return result(errors);
};

const validateRunbookStep = (
  step: OperationsRunbookStep,
  errors: ProductionOperationsError[],
): void => {
  if (!isNonEmptyString(step.stepId)) stringError(errors, 'stepId', 'OPERATIONS_RUNBOOK_STEP_ID_INVALID');
  if (!isNonEmptyString(step.title)) stringError(errors, 'title', 'OPERATIONS_RUNBOOK_STEP_TITLE_INVALID');
  if (!isOperationsRunbookOperation(step.operation)) errors.push(createProductionOperationsError('OPERATIONS_RUNBOOK_OPERATION_INVALID', 'Runbook step operation is not implemented by production operations.'));
  if (!isNonEmptyString(step.safeAction)) stringError(errors, 'safeAction', 'OPERATIONS_RUNBOOK_ACTION_INVALID');
  if (!isNonEmptyString(step.expectedOutcome)) stringError(errors, 'expectedOutcome', 'OPERATIONS_RUNBOOK_OUTCOME_INVALID');
  if (!isProductionOperationsMetadata(step.metadata)) errors.push(createProductionOperationsError('OPERATIONS_METADATA_INVALID', 'Runbook step metadata must be JSON-safe scalar metadata.'));
  if (containsUnsafeOperationalText([step.safeAction, step.expectedOutcome, step.metadata])) errors.push(createProductionOperationsError('OPERATIONS_RUNBOOK_UNSAFE', 'Runbook step contains unsafe or unimplemented operational text.'));
};

export const validateOperationsRunbook = (
  runbook: OperationsRunbook,
  policy: ProductionOperationsPolicy,
): ProductionOperationsValidationResult => {
  const errors: ProductionOperationsError[] = [];
  if (runbook.schemaVersion !== PRODUCTION_OPERATIONS_SCHEMA_VERSION) errors.push(createProductionOperationsError('OPERATIONS_SCHEMA_VERSION_INVALID', 'Unsupported runbook schema version.'));
  if (!isNonEmptyString(runbook.runbookId)) stringError(errors, 'runbookId', 'OPERATIONS_RUNBOOK_ID_INVALID');
  if (!isNonEmptyString(runbook.title)) stringError(errors, 'title', 'OPERATIONS_RUNBOOK_TITLE_INVALID');
  if (!isOperationsRunbookStatus(runbook.status)) errors.push(createProductionOperationsError('OPERATIONS_RUNBOOK_STATUS_INVALID', 'Runbook status is invalid.'));
  if (!Array.isArray(runbook.appliesTo) || runbook.appliesTo.length === 0 || runbook.appliesTo.some((kind) => !isOperationsComponentKind(kind)) || !uniqueStrings(runbook.appliesTo)) errors.push(createProductionOperationsError('OPERATIONS_RUNBOOK_COMPONENT_INVALID', 'Runbook appliesTo must contain unique valid component kinds.'));
  if (!Array.isArray(runbook.triggers) || runbook.triggers.length === 0 || runbook.triggers.some((severity) => !isOperationsSeverity(severity)) || !uniqueStrings(runbook.triggers)) errors.push(createProductionOperationsError('OPERATIONS_RUNBOOK_TRIGGER_INVALID', 'Runbook triggers must contain unique valid severities.'));
  if (!Array.isArray(runbook.steps) || runbook.steps.length === 0 || runbook.steps.length > policy.maxRunbookSteps) errors.push(createProductionOperationsError('OPERATIONS_RUNBOOK_STEPS_INVALID', 'Runbook steps must be non-empty and within policy limits.'));
  for (const step of runbook.steps) validateRunbookStep(step, errors);
  if (runbook.status === 'active' && (runbook.verifiedAt === undefined || !isStrictOperationsTimestamp(runbook.verifiedAt))) errors.push(createProductionOperationsError('OPERATIONS_RUNBOOK_VERIFICATION_REQUIRED', 'Active runbooks require canonical verifiedAt.'));
  if (runbook.verifiedAt !== undefined && !isStrictOperationsTimestamp(runbook.verifiedAt)) errors.push(createProductionOperationsError('OPERATIONS_TIMESTAMP_INVALID', 'verifiedAt must be canonical ISO.'));
  if (!isProductionOperationsMetadata(runbook.metadata)) errors.push(createProductionOperationsError('OPERATIONS_METADATA_INVALID', 'Runbook metadata must be JSON-safe scalar metadata.'));
  if (containsUnsafeOperationalText([runbook.title, runbook.metadata])) errors.push(createProductionOperationsError('OPERATIONS_RUNBOOK_UNSAFE', 'Runbook contains unsafe operational text.'));
  return result(errors);
};
