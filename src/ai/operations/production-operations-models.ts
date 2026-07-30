import type { DurableExecutionStatus } from '../durable-execution/index.js';

export const PRODUCTION_OPERATIONS_SCHEMA_VERSION = '1.0';

export type OperationsComponentKind =
  | 'system'
  | 'workspace'
  | 'durable_execution'
  | 'provider'
  | 'observability'
  | 'agent_coordination'
  | 'planning'
  | 'compatibility'
  | 'storage'
  | 'governance';

export type OperationsHealthStatus = 'healthy' | 'degraded' | 'unhealthy' | 'unknown';
export type OperationsSeverity = 'info' | 'warning' | 'error' | 'critical';
export type OperationsDegradedModeStatus = 'active' | 'resolved';
export type OperationsShutdownStrategy = 'drain' | 'checkpoint_then_stop' | 'reject_new_work';
export type OperationsShutdownPlanStatus = 'ready' | 'blocked';
export type OperationsShutdownStepKind =
  | 'stop_accepting_work'
  | 'wait_for_checkpoint'
  | 'drain_execution'
  | 'stop_runtime'
  | 'verify_stopped';
export type OperationsRecoveryPlanStatus = 'ready' | 'blocked' | 'noop';
export type OperationsRecoveryActionType =
  | 'resume_from_checkpoint'
  | 'inspect_uncheckpointed'
  | 'requeue_pending'
  | 'no_action';
export type OperationsAlertStatus = 'open' | 'acknowledged' | 'resolved';
export type OperationsIncidentStatus = 'open' | 'mitigating' | 'resolved';
export type OperationsBackupScope = 'configuration' | 'workspace' | 'metadata' | 'audit_log';
export type OperationsBackupSchedule = 'manual' | 'hourly' | 'daily' | 'weekly';
export type OperationsBackupPlanStatus = 'planned' | 'verified' | 'blocked';
export type OperationsRestorePlanStatus = 'planned' | 'verified' | 'blocked';
export type OperationsDisasterRecoveryTestStatus = 'planned' | 'passed' | 'failed';
export type OperationsRunbookStatus = 'draft' | 'active' | 'retired';
export type OperationsRunbookOperation =
  | 'record_health'
  | 'declare_degraded_mode'
  | 'plan_shutdown'
  | 'plan_startup_recovery'
  | 'raise_alert'
  | 'open_incident'
  | 'plan_backup'
  | 'plan_restore'
  | 'record_dr_test'
  | 'build_metrics_snapshot';

export const OPERATIONS_COMPONENT_KINDS = Object.freeze([
  'system',
  'workspace',
  'durable_execution',
  'provider',
  'observability',
  'agent_coordination',
  'planning',
  'compatibility',
  'storage',
  'governance',
] as const satisfies readonly OperationsComponentKind[]);

export const OPERATIONS_HEALTH_STATUSES = Object.freeze([
  'healthy',
  'degraded',
  'unhealthy',
  'unknown',
] as const satisfies readonly OperationsHealthStatus[]);

export const OPERATIONS_SEVERITIES = Object.freeze([
  'info',
  'warning',
  'error',
  'critical',
] as const satisfies readonly OperationsSeverity[]);

export const OPERATIONS_SHUTDOWN_STRATEGIES = Object.freeze([
  'drain',
  'checkpoint_then_stop',
  'reject_new_work',
] as const satisfies readonly OperationsShutdownStrategy[]);

export const OPERATIONS_BACKUP_SCOPES = Object.freeze([
  'configuration',
  'workspace',
  'metadata',
  'audit_log',
] as const satisfies readonly OperationsBackupScope[]);

export const OPERATIONS_BACKUP_SCHEDULES = Object.freeze([
  'manual',
  'hourly',
  'daily',
  'weekly',
] as const satisfies readonly OperationsBackupSchedule[]);

export const OPERATIONS_DR_TEST_STATUSES = Object.freeze([
  'planned',
  'passed',
  'failed',
] as const satisfies readonly OperationsDisasterRecoveryTestStatus[]);

export const OPERATIONS_RUNBOOK_STATUSES = Object.freeze([
  'draft',
  'active',
  'retired',
] as const satisfies readonly OperationsRunbookStatus[]);

export const OPERATIONS_RUNBOOK_OPERATIONS = Object.freeze([
  'record_health',
  'declare_degraded_mode',
  'plan_shutdown',
  'plan_startup_recovery',
  'raise_alert',
  'open_incident',
  'plan_backup',
  'plan_restore',
  'record_dr_test',
  'build_metrics_snapshot',
] as const satisfies readonly OperationsRunbookOperation[]);

export const isOperationsComponentKind = (value: unknown): value is OperationsComponentKind =>
  typeof value === 'string' && OPERATIONS_COMPONENT_KINDS.includes(value as OperationsComponentKind);

export const isOperationsHealthStatus = (value: unknown): value is OperationsHealthStatus =>
  typeof value === 'string' && OPERATIONS_HEALTH_STATUSES.includes(value as OperationsHealthStatus);

export const isOperationsSeverity = (value: unknown): value is OperationsSeverity =>
  typeof value === 'string' && OPERATIONS_SEVERITIES.includes(value as OperationsSeverity);

export const isOperationsShutdownStrategy = (value: unknown): value is OperationsShutdownStrategy =>
  typeof value === 'string' && OPERATIONS_SHUTDOWN_STRATEGIES.includes(value as OperationsShutdownStrategy);

export const isOperationsBackupScope = (value: unknown): value is OperationsBackupScope =>
  typeof value === 'string' && OPERATIONS_BACKUP_SCOPES.includes(value as OperationsBackupScope);

export const isOperationsBackupSchedule = (value: unknown): value is OperationsBackupSchedule =>
  typeof value === 'string' && OPERATIONS_BACKUP_SCHEDULES.includes(value as OperationsBackupSchedule);

export const isOperationsDisasterRecoveryTestStatus = (value: unknown): value is OperationsDisasterRecoveryTestStatus =>
  typeof value === 'string' && OPERATIONS_DR_TEST_STATUSES.includes(value as OperationsDisasterRecoveryTestStatus);

export const isOperationsRunbookStatus = (value: unknown): value is OperationsRunbookStatus =>
  typeof value === 'string' && OPERATIONS_RUNBOOK_STATUSES.includes(value as OperationsRunbookStatus);

export const isOperationsRunbookOperation = (value: unknown): value is OperationsRunbookOperation =>
  typeof value === 'string' && OPERATIONS_RUNBOOK_OPERATIONS.includes(value as OperationsRunbookOperation);

export type ProductionOperationsMetadataValue = string | number | boolean | null;
export type ProductionOperationsMetadata = Readonly<Record<string, ProductionOperationsMetadataValue>>;

export const createProductionOperationsMetadata = (
  metadata: ProductionOperationsMetadata = Object.freeze({}),
): ProductionOperationsMetadata => Object.freeze({ ...metadata });

export const isProductionOperationsMetadata = (value: unknown): value is ProductionOperationsMetadata => {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  return Object.entries(value as Readonly<Record<string, unknown>>).every(([key, nested]) =>
    key.trim().length > 0 &&
    (nested === null ||
      typeof nested === 'string' ||
      typeof nested === 'boolean' ||
      (typeof nested === 'number' && Number.isFinite(nested))),
  );
};

export type OperationsHealthSignal = Readonly<{
  schemaVersion: typeof PRODUCTION_OPERATIONS_SCHEMA_VERSION;
  signalId: string;
  componentId: string;
  componentKind: OperationsComponentKind;
  status: OperationsHealthStatus;
  severity: OperationsSeverity;
  observedAt: string;
  safeSummary: string;
  sourceRefs: readonly string[];
  metadata: ProductionOperationsMetadata;
}>;

export type OperationsDegradedModeRequest = Readonly<{
  modeId: string;
  componentId: string;
  reason: string;
  severity: OperationsSeverity;
  startedAt: string;
  disabledOperations: readonly OperationsRunbookOperation[];
  requiredRunbookIds: readonly string[];
  metadata: ProductionOperationsMetadata;
}>;

export type OperationsDegradedModeRecord = Readonly<{
  schemaVersion: typeof PRODUCTION_OPERATIONS_SCHEMA_VERSION;
  modeId: string;
  componentId: string;
  status: OperationsDegradedModeStatus;
  reason: string;
  severity: OperationsSeverity;
  startedAt: string;
  resolvedAt?: string;
  disabledOperations: readonly OperationsRunbookOperation[];
  requiredRunbookIds: readonly string[];
  metadata: ProductionOperationsMetadata;
}>;

export type OperationsExecutionRef = Readonly<{
  executionId: string;
  status: DurableExecutionStatus;
  updatedAt: string;
  checkpointId?: string;
  metadata: ProductionOperationsMetadata;
}>;

export type OperationsGracefulShutdownRequest = Readonly<{
  requestId: string;
  reason: string;
  requestedAt: string;
  strategy: OperationsShutdownStrategy;
  activeExecutions: readonly OperationsExecutionRef[];
  requiredCheckpoint: true;
  stopAcceptingNewWork: true;
  metadata: ProductionOperationsMetadata;
}>;

export type OperationsShutdownStep = Readonly<{
  stepId: string;
  kind: OperationsShutdownStepKind;
  title: string;
  executionId?: string;
  requiresCheckpoint: boolean;
  safeSummary: string;
  metadata: ProductionOperationsMetadata;
}>;

export type OperationsGracefulShutdownPlan = Readonly<{
  schemaVersion: typeof PRODUCTION_OPERATIONS_SCHEMA_VERSION;
  planId: string;
  requestId: string;
  status: OperationsShutdownPlanStatus;
  strategy: OperationsShutdownStrategy;
  canProceed: boolean;
  reason: string;
  steps: readonly OperationsShutdownStep[];
  blockedExecutionIds: readonly string[];
  createdAt: string;
  metadata: ProductionOperationsMetadata;
}>;

export type OperationsStartupRecoveryRequest = Readonly<{
  requestId: string;
  observedAt: string;
  executions: readonly OperationsExecutionRef[];
  startupMarkerRefs: readonly string[];
  metadata: ProductionOperationsMetadata;
}>;

export type OperationsRecoveryAction = Readonly<{
  actionId: string;
  actionType: OperationsRecoveryActionType;
  executionId?: string;
  checkpointId?: string;
  safeSummary: string;
  metadata: ProductionOperationsMetadata;
}>;

export type OperationsStartupRecoveryPlan = Readonly<{
  schemaVersion: typeof PRODUCTION_OPERATIONS_SCHEMA_VERSION;
  planId: string;
  requestId: string;
  status: OperationsRecoveryPlanStatus;
  actions: readonly OperationsRecoveryAction[];
  blockedExecutionIds: readonly string[];
  createdAt: string;
  metadata: ProductionOperationsMetadata;
}>;

export type OperationsHealthCounts = Readonly<{
  total: number;
  healthy: number;
  degraded: number;
  unhealthy: number;
  unknown: number;
}>;

export type OperationsMetricCounts = Readonly<{
  activeDegradedModes: number;
  openAlerts: number;
  acknowledgedAlerts: number;
  openIncidents: number;
  blockedShutdownPlans: number;
  readyShutdownPlans: number;
  recoveryPlans: number;
  backupPlans: number;
  restorePlans: number;
  disasterRecoveryTests: number;
  runbooks: number;
}>;

export type OperationalMetricsSnapshot = Readonly<{
  schemaVersion: typeof PRODUCTION_OPERATIONS_SCHEMA_VERSION;
  snapshotId: string;
  status: OperationsHealthStatus;
  generatedAt: string;
  health: OperationsHealthCounts;
  counts: OperationsMetricCounts;
  metadata: ProductionOperationsMetadata;
}>;

export type OperationsAlertRequest = Readonly<{
  alertId: string;
  signalId: string;
  componentId: string;
  severity: OperationsSeverity;
  safeSummary: string;
  triggeredAt: string;
  runbookId?: string;
  metadata: ProductionOperationsMetadata;
}>;

export type OperationsAlertRecord = Readonly<{
  schemaVersion: typeof PRODUCTION_OPERATIONS_SCHEMA_VERSION;
  alertId: string;
  signalId: string;
  componentId: string;
  status: OperationsAlertStatus;
  severity: OperationsSeverity;
  safeSummary: string;
  triggeredAt: string;
  acknowledgedAt?: string;
  acknowledgedBy?: string;
  resolvedAt?: string;
  runbookId?: string;
  metadata: ProductionOperationsMetadata;
}>;

export type OperationsIncidentRequest = Readonly<{
  incidentId: string;
  title: string;
  severity: OperationsSeverity;
  openedAt: string;
  relatedAlertIds: readonly string[];
  safeSummary: string;
  runbookId?: string;
  metadata: ProductionOperationsMetadata;
}>;

export type OperationsIncidentRecord = Readonly<{
  schemaVersion: typeof PRODUCTION_OPERATIONS_SCHEMA_VERSION;
  incidentId: string;
  title: string;
  status: OperationsIncidentStatus;
  severity: OperationsSeverity;
  openedAt: string;
  relatedAlertIds: readonly string[];
  safeSummary: string;
  resolvedAt?: string;
  resolutionSummary?: string;
  runbookId?: string;
  metadata: ProductionOperationsMetadata;
}>;

export type OperationsBackupPlanRequest = Readonly<{
  planId: string;
  resourceId: string;
  scope: OperationsBackupScope;
  schedule: OperationsBackupSchedule;
  retentionDays: number;
  storageRef: string;
  createdAt: string;
  metadata: ProductionOperationsMetadata;
}>;

export type OperationsBackupPlan = OperationsBackupPlanRequest & Readonly<{
  schemaVersion: typeof PRODUCTION_OPERATIONS_SCHEMA_VERSION;
  status: OperationsBackupPlanStatus;
}>;

export type OperationsRestorePlanRequest = Readonly<{
  planId: string;
  backupPlanId: string;
  targetResourceId: string;
  requestedAt: string;
  dryRunRequired: true;
  metadata: ProductionOperationsMetadata;
}>;

export type OperationsRestorePlan = OperationsRestorePlanRequest & Readonly<{
  schemaVersion: typeof PRODUCTION_OPERATIONS_SCHEMA_VERSION;
  status: OperationsRestorePlanStatus;
}>;

export type OperationsDisasterRecoveryTest = Readonly<{
  schemaVersion: typeof PRODUCTION_OPERATIONS_SCHEMA_VERSION;
  testId: string;
  backupPlanId: string;
  restorePlanId: string;
  status: OperationsDisasterRecoveryTestStatus;
  scenario: string;
  testedAt: string;
  safeSummary: string;
  evidenceRefs: readonly string[];
  metadata: ProductionOperationsMetadata;
}>;

export type OperationsRunbookStep = Readonly<{
  stepId: string;
  title: string;
  operation: OperationsRunbookOperation;
  safeAction: string;
  expectedOutcome: string;
  metadata: ProductionOperationsMetadata;
}>;

export type OperationsRunbook = Readonly<{
  schemaVersion: typeof PRODUCTION_OPERATIONS_SCHEMA_VERSION;
  runbookId: string;
  title: string;
  status: OperationsRunbookStatus;
  appliesTo: readonly OperationsComponentKind[];
  triggers: readonly OperationsSeverity[];
  steps: readonly OperationsRunbookStep[];
  verifiedAt?: string;
  metadata: ProductionOperationsMetadata;
}>;

export type ProductionOperationsError = Readonly<{
  code: string;
  message: string;
  retryable: boolean;
  severity: 'error' | 'critical';
  metadata: ProductionOperationsMetadata;
}>;

export type ProductionOperationsWarning = Readonly<{
  code: string;
  message: string;
  severity: 'info' | 'warning';
  metadata: ProductionOperationsMetadata;
}>;

export type ProductionOperationsValidationResult = Readonly<{
  valid: boolean;
  warnings: readonly ProductionOperationsWarning[];
  errors: readonly ProductionOperationsError[];
}>;

export type ProductionOperationsAuditEventType =
  | 'operations.health.recorded'
  | 'operations.health.blocked'
  | 'operations.degraded.started'
  | 'operations.degraded.resolved'
  | 'operations.degraded.blocked'
  | 'operations.shutdown.planned'
  | 'operations.shutdown.blocked'
  | 'operations.startup_recovery.planned'
  | 'operations.startup_recovery.blocked'
  | 'operations.metrics.snapshot.created'
  | 'operations.alert.raised'
  | 'operations.alert.acknowledged'
  | 'operations.alert.resolved'
  | 'operations.alert.blocked'
  | 'operations.incident.opened'
  | 'operations.incident.resolved'
  | 'operations.incident.blocked'
  | 'operations.backup.planned'
  | 'operations.backup.blocked'
  | 'operations.restore.planned'
  | 'operations.restore.blocked'
  | 'operations.dr_test.recorded'
  | 'operations.dr_test.blocked'
  | 'operations.runbook.registered'
  | 'operations.runbook.blocked'
  | 'operations.state.cleared';

export type ProductionOperationsAuditEvent = Readonly<{
  eventId: string;
  subjectId: string;
  sequence: number;
  eventType: ProductionOperationsAuditEventType;
  timestamp: string;
  safeSummary: string;
  metadata: ProductionOperationsMetadata;
}>;

export type ProductionOperationsResult<TValue = OperationsHealthSignal> = Readonly<{
  ok: boolean;
  value?: TValue;
  values: readonly TValue[];
  warnings: readonly ProductionOperationsWarning[];
  errors: readonly ProductionOperationsError[];
  auditEvents: readonly ProductionOperationsAuditEvent[];
  metadata: ProductionOperationsMetadata;
}>;

export const createProductionOperationsError = (
  code: string,
  message: string,
  metadata: ProductionOperationsMetadata = Object.freeze({}),
  retryable = false,
): ProductionOperationsError => Object.freeze({
  code,
  message,
  retryable,
  severity: 'error',
  metadata: createProductionOperationsMetadata(metadata),
});

export const createProductionOperationsWarning = (
  code: string,
  message: string,
  metadata: ProductionOperationsMetadata = Object.freeze({}),
): ProductionOperationsWarning => Object.freeze({
  code,
  message,
  severity: 'warning',
  metadata: createProductionOperationsMetadata(metadata),
});

const sanitizeSegment = (value: string): string => {
  const normalized = value.trim().toLowerCase().replace(/[^a-z0-9]+/gu, '.').replace(/^\.+|\.+$/gu, '');
  return normalized.length > 0 ? normalized : 'ref';
};

export const deterministicOperationsAuditEventId = (subjectId: string, sequence: number): string => {
  if (!Number.isInteger(sequence) || sequence < 0) throw new Error('sequence must be a non-negative integer');
  return `operations.audit.${sanitizeSegment(subjectId)}.${sequence.toString().padStart(6, '0')}`;
};

export const deterministicGracefulShutdownPlanId = (requestId: string): string =>
  `operations.shutdown.${sanitizeSegment(requestId)}`;

export const deterministicStartupRecoveryPlanId = (requestId: string): string =>
  `operations.recovery.${sanitizeSegment(requestId)}`;
