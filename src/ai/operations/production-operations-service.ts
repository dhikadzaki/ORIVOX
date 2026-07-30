import {
  DURABLE_TERMINAL_STATUSES,
  type DurableExecutionStatus,
} from '../durable-execution/index.js';
import {
  PRODUCTION_OPERATIONS_SCHEMA_VERSION,
  createProductionOperationsError,
  createProductionOperationsMetadata,
  deterministicGracefulShutdownPlanId,
  deterministicOperationsAuditEventId,
  deterministicStartupRecoveryPlanId,
  type OperationalMetricsSnapshot,
  type OperationsAlertRecord,
  type OperationsAlertRequest,
  type OperationsBackupPlan,
  type OperationsBackupPlanRequest,
  type OperationsDegradedModeRecord,
  type OperationsDegradedModeRequest,
  type OperationsDisasterRecoveryTest,
  type OperationsGracefulShutdownPlan,
  type OperationsGracefulShutdownRequest,
  type OperationsHealthCounts,
  type OperationsHealthSignal,
  type OperationsHealthStatus,
  type OperationsIncidentRecord,
  type OperationsIncidentRequest,
  type OperationsMetricCounts,
  type OperationsRecoveryAction,
  type OperationsRestorePlan,
  type OperationsRestorePlanRequest,
  type OperationsRunbook,
  type OperationsShutdownStep,
  type OperationsStartupRecoveryPlan,
  type OperationsStartupRecoveryRequest,
  type ProductionOperationsAuditEvent,
  type ProductionOperationsAuditEventType,
  type ProductionOperationsError,
  type ProductionOperationsResult,
} from './production-operations-models.js';
import { DEFAULT_PRODUCTION_OPERATIONS_POLICY, createProductionOperationsPolicy, type ProductionOperationsPolicy } from './production-operations-policy.js';
import {
  isStrictOperationsTimestamp,
  validateOperationsAlertRequest,
  validateOperationsBackupPlan,
  validateOperationsBackupPlanRequest,
  validateOperationsDegradedModeRecord,
  validateOperationsDegradedModeRequest,
  validateOperationsDisasterRecoveryTest,
  validateOperationsGracefulShutdownRequest,
  validateOperationsHealthSignal,
  validateOperationsIncidentRequest,
  validateOperationsRestorePlan,
  validateOperationsRestorePlanRequest,
  validateOperationsRunbook,
  validateOperationsStartupRecoveryRequest,
  validateProductionOperationsPolicy,
} from './production-operations-validation.js';

export type ProductionOperationsService = Readonly<{
  registerRunbook(runbook: OperationsRunbook): ProductionOperationsResult<OperationsRunbook>;
  recordHealth(signal: OperationsHealthSignal): ProductionOperationsResult<OperationsHealthSignal>;
  declareDegradedMode(request: OperationsDegradedModeRequest): ProductionOperationsResult<OperationsDegradedModeRecord>;
  resolveDegradedMode(modeId: string, timestamp: string): ProductionOperationsResult<OperationsDegradedModeRecord>;
  planGracefulShutdown(request: OperationsGracefulShutdownRequest): ProductionOperationsResult<OperationsGracefulShutdownPlan>;
  planStartupRecovery(request: OperationsStartupRecoveryRequest): ProductionOperationsResult<OperationsStartupRecoveryPlan>;
  buildMetricsSnapshot(snapshotId: string, timestamp: string): ProductionOperationsResult<OperationalMetricsSnapshot>;
  raiseAlert(request: OperationsAlertRequest): ProductionOperationsResult<OperationsAlertRecord>;
  acknowledgeAlert(alertId: string, timestamp: string, ownerId: string): ProductionOperationsResult<OperationsAlertRecord>;
  resolveAlert(alertId: string, timestamp: string): ProductionOperationsResult<OperationsAlertRecord>;
  openIncident(request: OperationsIncidentRequest): ProductionOperationsResult<OperationsIncidentRecord>;
  resolveIncident(incidentId: string, timestamp: string, resolutionSummary: string): ProductionOperationsResult<OperationsIncidentRecord>;
  createBackupPlan(request: OperationsBackupPlanRequest): ProductionOperationsResult<OperationsBackupPlan>;
  createRestorePlan(request: OperationsRestorePlanRequest): ProductionOperationsResult<OperationsRestorePlan>;
  recordDisasterRecoveryTest(test: OperationsDisasterRecoveryTest): ProductionOperationsResult<OperationsDisasterRecoveryTest>;
  getRunbook(runbookId: string): OperationsRunbook | undefined;
  getHealthSignal(signalId: string): OperationsHealthSignal | undefined;
  getDegradedMode(modeId: string): OperationsDegradedModeRecord | undefined;
  getShutdownPlan(planId: string): OperationsGracefulShutdownPlan | undefined;
  getStartupRecoveryPlan(planId: string): OperationsStartupRecoveryPlan | undefined;
  getMetricsSnapshot(snapshotId: string): OperationalMetricsSnapshot | undefined;
  getAlert(alertId: string): OperationsAlertRecord | undefined;
  getIncident(incidentId: string): OperationsIncidentRecord | undefined;
  getBackupPlan(planId: string): OperationsBackupPlan | undefined;
  getRestorePlan(planId: string): OperationsRestorePlan | undefined;
  getDisasterRecoveryTest(testId: string): OperationsDisasterRecoveryTest | undefined;
  listAuditEvents(subjectId?: string): readonly ProductionOperationsAuditEvent[];
  clear(timestamp: string): ProductionOperationsResult;
}>;

const ACTIVE_EXECUTION_STATUSES: readonly DurableExecutionStatus[] = Object.freeze([
  'running',
  'waiting',
  'waiting_for_approval',
  'paused',
  'retrying',
  'compensating',
]);

const HEALTH_STATUS_RANK: Readonly<Record<OperationsHealthStatus, number>> = Object.freeze({
  healthy: 0,
  unknown: 1,
  degraded: 2,
  unhealthy: 3,
});

const safeTimestamp = (timestamp: string): string =>
  isStrictOperationsTimestamp(timestamp) ? timestamp : '1970-01-01T00:00:00.000Z';

const isActiveExecutionStatus = (status: DurableExecutionStatus): boolean => ACTIVE_EXECUTION_STATUSES.includes(status);
const isTerminalExecutionStatus = (status: DurableExecutionStatus): boolean =>
  (DURABLE_TERMINAL_STATUSES as readonly DurableExecutionStatus[]).includes(status);

const cloneHealthSignal = (signal: OperationsHealthSignal): OperationsHealthSignal => structuredClone(signal) as OperationsHealthSignal;
const cloneDegradedMode = (mode: OperationsDegradedModeRecord): OperationsDegradedModeRecord => structuredClone(mode) as OperationsDegradedModeRecord;
const cloneShutdownPlan = (plan: OperationsGracefulShutdownPlan): OperationsGracefulShutdownPlan => structuredClone(plan) as OperationsGracefulShutdownPlan;
const cloneRecoveryPlan = (plan: OperationsStartupRecoveryPlan): OperationsStartupRecoveryPlan => structuredClone(plan) as OperationsStartupRecoveryPlan;
const cloneMetricsSnapshot = (snapshot: OperationalMetricsSnapshot): OperationalMetricsSnapshot => structuredClone(snapshot) as OperationalMetricsSnapshot;
const cloneAlert = (alert: OperationsAlertRecord): OperationsAlertRecord => structuredClone(alert) as OperationsAlertRecord;
const cloneIncident = (incident: OperationsIncidentRecord): OperationsIncidentRecord => structuredClone(incident) as OperationsIncidentRecord;
const cloneBackupPlan = (plan: OperationsBackupPlan): OperationsBackupPlan => structuredClone(plan) as OperationsBackupPlan;
const cloneRestorePlan = (plan: OperationsRestorePlan): OperationsRestorePlan => structuredClone(plan) as OperationsRestorePlan;
const cloneDrTest = (test: OperationsDisasterRecoveryTest): OperationsDisasterRecoveryTest => structuredClone(test) as OperationsDisasterRecoveryTest;
const cloneRunbook = (runbook: OperationsRunbook): OperationsRunbook => structuredClone(runbook) as OperationsRunbook;

const result = <TValue>(details: Partial<ProductionOperationsResult<TValue>> = Object.freeze({})): ProductionOperationsResult<TValue> => Object.freeze({
  ok: details.ok ?? (details.errors === undefined || details.errors.length === 0),
  ...(details.value === undefined ? {} : { value: details.value }),
  values: Object.freeze([...(details.values ?? [])]),
  warnings: Object.freeze([...(details.warnings ?? [])]),
  errors: Object.freeze([...(details.errors ?? [])]),
  auditEvents: Object.freeze([...(details.auditEvents ?? [])]),
  metadata: createProductionOperationsMetadata(details.metadata),
});

const emptyHealthCounts = (): OperationsHealthCounts => Object.freeze({
  total: 0,
  healthy: 0,
  degraded: 0,
  unhealthy: 0,
  unknown: 0,
});

export const createProductionOperationsService = (
  policy: ProductionOperationsPolicy = DEFAULT_PRODUCTION_OPERATIONS_POLICY,
): ProductionOperationsService => {
  const resolvedPolicy = createProductionOperationsPolicy(policy);
  let healthSignals = Object.freeze([] as OperationsHealthSignal[]);
  let degradedModes = Object.freeze([] as OperationsDegradedModeRecord[]);
  let shutdownPlans = Object.freeze([] as OperationsGracefulShutdownPlan[]);
  let recoveryPlans = Object.freeze([] as OperationsStartupRecoveryPlan[]);
  let metricsSnapshots = Object.freeze([] as OperationalMetricsSnapshot[]);
  let alerts = Object.freeze([] as OperationsAlertRecord[]);
  let incidents = Object.freeze([] as OperationsIncidentRecord[]);
  let backupPlans = Object.freeze([] as OperationsBackupPlan[]);
  let restorePlans = Object.freeze([] as OperationsRestorePlan[]);
  let drTests = Object.freeze([] as OperationsDisasterRecoveryTest[]);
  let runbooks = Object.freeze([] as OperationsRunbook[]);
  let auditEvents = Object.freeze([] as ProductionOperationsAuditEvent[]);

  const appendEvent = (event: ProductionOperationsAuditEvent): void => {
    auditEvents = Object.freeze([...auditEvents, event].sort((left, right) => left.subjectId.localeCompare(right.subjectId) || left.sequence - right.sequence));
  };

  const eventFor = (
    subjectId: string,
    eventType: ProductionOperationsAuditEventType,
    timestamp: string,
    safeSummary: string,
  ): ProductionOperationsAuditEvent => {
    const sequence = auditEvents.filter((event) => event.subjectId === subjectId).length + 1;
    return Object.freeze({
      eventId: deterministicOperationsAuditEventId(subjectId, sequence),
      subjectId,
      sequence,
      eventType,
      timestamp: safeTimestamp(timestamp),
      safeSummary,
      metadata: createProductionOperationsMetadata(),
    });
  };

  const fail = <TValue>(
    subjectId: string,
    eventType: ProductionOperationsAuditEventType,
    timestamp: string,
    summary: string,
    errors: readonly ProductionOperationsError[],
  ): ProductionOperationsResult<TValue> => {
    const event = eventFor(subjectId, eventType, timestamp, summary);
    appendEvent(event);
    return result({ ok: false, errors, auditEvents: Object.freeze([event]) });
  };

  const activeRunbook = (runbookId: string): OperationsRunbook | undefined =>
    runbooks.find((runbook) => runbook.runbookId === runbookId && runbook.status === 'active');

  const runbookErrors = (runbookIds: readonly string[]): readonly ProductionOperationsError[] => Object.freeze(runbookIds
    .filter((runbookId) => activeRunbook(runbookId) === undefined)
    .map((runbookId) => createProductionOperationsError('OPERATIONS_RUNBOOK_NOT_ACTIVE', `Runbook ${runbookId} is not registered as active.`)));

  const latestHealthSignals = (): readonly OperationsHealthSignal[] => {
    const latest = new Map<string, OperationsHealthSignal>();
    const sorted = [...healthSignals].sort((left, right) =>
      left.componentId.localeCompare(right.componentId) ||
      Date.parse(right.observedAt) - Date.parse(left.observedAt) ||
      left.signalId.localeCompare(right.signalId),
    );
    for (const signal of sorted) {
      if (!latest.has(signal.componentId)) latest.set(signal.componentId, signal);
    }
    return Object.freeze([...latest.values()].sort((left, right) => left.componentId.localeCompare(right.componentId)));
  };

  const countHealth = (): OperationsHealthCounts => {
    const counts = { ...emptyHealthCounts() };
    for (const signal of latestHealthSignals()) {
      counts.total += 1;
      counts[signal.status] += 1;
    }
    return Object.freeze(counts);
  };

  const operationCounts = (): OperationsMetricCounts => Object.freeze({
    activeDegradedModes: degradedModes.filter((mode) => mode.status === 'active').length,
    openAlerts: alerts.filter((alert) => alert.status === 'open').length,
    acknowledgedAlerts: alerts.filter((alert) => alert.status === 'acknowledged').length,
    openIncidents: incidents.filter((incident) => incident.status !== 'resolved').length,
    blockedShutdownPlans: shutdownPlans.filter((plan) => plan.status === 'blocked').length,
    readyShutdownPlans: shutdownPlans.filter((plan) => plan.status === 'ready').length,
    recoveryPlans: recoveryPlans.length,
    backupPlans: backupPlans.length,
    restorePlans: restorePlans.length,
    disasterRecoveryTests: drTests.length,
    runbooks: runbooks.length,
  });

  const deriveStatus = (): OperationsHealthStatus => {
    const latest = latestHealthSignals();
    if (latest.length === 0) return 'unknown';
    const worstHealth = latest.reduce<OperationsHealthStatus>((worst, signal) =>
      HEALTH_STATUS_RANK[signal.status] > HEALTH_STATUS_RANK[worst] ? signal.status : worst,
    'healthy');
    if (worstHealth === 'unhealthy') return 'unhealthy';
    if (incidents.some((incident) => incident.status !== 'resolved' && incident.severity === 'critical')) return 'unhealthy';
    if (worstHealth === 'degraded' || degradedModes.some((mode) => mode.status === 'active') || alerts.some((alert) => alert.status !== 'resolved')) return 'degraded';
    return worstHealth;
  };

  const storeRunbook = (runbook: OperationsRunbook): void => {
    runbooks = Object.freeze([...runbooks.filter((item) => item.runbookId !== runbook.runbookId), cloneRunbook(runbook)].sort((left, right) => left.runbookId.localeCompare(right.runbookId)));
  };

  const storeDegradedMode = (mode: OperationsDegradedModeRecord): void => {
    degradedModes = Object.freeze([...degradedModes.filter((item) => item.modeId !== mode.modeId), cloneDegradedMode(mode)].sort((left, right) => left.modeId.localeCompare(right.modeId)));
  };

  const storeAlert = (alert: OperationsAlertRecord): void => {
    alerts = Object.freeze([...alerts.filter((item) => item.alertId !== alert.alertId), cloneAlert(alert)].sort((left, right) => left.alertId.localeCompare(right.alertId)));
  };

  const storeIncident = (incident: OperationsIncidentRecord): void => {
    incidents = Object.freeze([...incidents.filter((item) => item.incidentId !== incident.incidentId), cloneIncident(incident)].sort((left, right) => left.incidentId.localeCompare(right.incidentId)));
  };

  const shutdownSteps = (request: OperationsGracefulShutdownRequest): readonly OperationsShutdownStep[] => Object.freeze([
    Object.freeze({
      stepId: 'shutdown.step.001.stop.accepting.work',
      kind: 'stop_accepting_work' as const,
      title: 'Stop accepting new work',
      requiresCheckpoint: false,
      safeSummary: 'Reject or queue new work before runtime shutdown proceeds.',
      metadata: createProductionOperationsMetadata(),
    }),
    ...request.activeExecutions.map((execution, index): OperationsShutdownStep => {
      const needsCheckpoint = isActiveExecutionStatus(execution.status) && execution.checkpointId === undefined;
      return Object.freeze({
        stepId: `shutdown.step.${(index + 2).toString().padStart(3, '0')}.${needsCheckpoint ? 'wait.checkpoint' : 'drain.execution'}`,
        kind: needsCheckpoint ? 'wait_for_checkpoint' : 'drain_execution',
        title: needsCheckpoint ? 'Wait for checkpoint' : 'Drain checkpointed execution',
        executionId: execution.executionId,
        requiresCheckpoint: isActiveExecutionStatus(execution.status),
        safeSummary: needsCheckpoint ? 'Do not interrupt active execution before checkpoint exists.' : 'Drain execution using recorded checkpoint metadata.',
        metadata: createProductionOperationsMetadata({ status: execution.status, checkpointed: execution.checkpointId !== undefined }),
      });
    }),
    Object.freeze({
      stepId: 'shutdown.step.998.stop.runtime',
      kind: 'stop_runtime' as const,
      title: 'Stop runtime',
      requiresCheckpoint: false,
      safeSummary: 'Stop runtime only after checkpoint and drain preconditions are satisfied.',
      metadata: createProductionOperationsMetadata(),
    }),
    Object.freeze({
      stepId: 'shutdown.step.999.verify.stopped',
      kind: 'verify_stopped' as const,
      title: 'Verify stopped state',
      requiresCheckpoint: false,
      safeSummary: 'Record post-shutdown verification metadata.',
      metadata: createProductionOperationsMetadata(),
    }),
  ]);

  const recoveryActions = (request: OperationsStartupRecoveryRequest): readonly OperationsRecoveryAction[] => Object.freeze(request.executions.map((execution, index): OperationsRecoveryAction => {
    if (isTerminalExecutionStatus(execution.status)) {
      return Object.freeze({
        actionId: `recovery.action.${(index + 1).toString().padStart(3, '0')}.noop`,
        actionType: 'no_action' as const,
        executionId: execution.executionId,
        safeSummary: 'Terminal execution requires no startup recovery action.',
        metadata: createProductionOperationsMetadata({ status: execution.status }),
      });
    }
    if (execution.status === 'pending' || execution.status === 'queued') {
      return Object.freeze({
        actionId: `recovery.action.${(index + 1).toString().padStart(3, '0')}.requeue`,
        actionType: 'requeue_pending' as const,
        executionId: execution.executionId,
        safeSummary: 'Pending or queued execution can be requeued by runtime adapter.',
        metadata: createProductionOperationsMetadata({ status: execution.status }),
      });
    }
    if (execution.checkpointId !== undefined) {
      return Object.freeze({
        actionId: `recovery.action.${(index + 1).toString().padStart(3, '0')}.resume`,
        actionType: 'resume_from_checkpoint' as const,
        executionId: execution.executionId,
        checkpointId: execution.checkpointId,
        safeSummary: 'Recover execution from recorded checkpoint metadata.',
        metadata: createProductionOperationsMetadata({ status: execution.status }),
      });
    }
    return Object.freeze({
      actionId: `recovery.action.${(index + 1).toString().padStart(3, '0')}.inspect`,
      actionType: 'inspect_uncheckpointed' as const,
      executionId: execution.executionId,
      safeSummary: 'Manual inspection is required before recovery because no checkpoint is recorded.',
      metadata: createProductionOperationsMetadata({ status: execution.status }),
    });
  }));

  const service: ProductionOperationsService = Object.freeze({
    registerRunbook: (runbook): ProductionOperationsResult<OperationsRunbook> => {
      const validation = validateOperationsRunbook(runbook, resolvedPolicy);
      const errors = [...validateProductionOperationsPolicy(resolvedPolicy).errors, ...validation.errors];
      if (runbooks.some((item) => item.runbookId === runbook.runbookId)) errors.push(createProductionOperationsError('OPERATIONS_RUNBOOK_DUPLICATE', 'Runbook already exists.'));
      if (errors.length > 0) return fail(runbook.runbookId, 'operations.runbook.blocked', runbook.verifiedAt ?? '1970-01-01T00:00:00.000Z', 'Runbook registration blocked.', errors);
      storeRunbook(runbook);
      const event = eventFor(runbook.runbookId, 'operations.runbook.registered', runbook.verifiedAt ?? '1970-01-01T00:00:00.000Z', 'Operations runbook registered.');
      appendEvent(event);
      return result({ value: cloneRunbook(runbook), values: Object.freeze([cloneRunbook(runbook)]), auditEvents: Object.freeze([event]) });
    },
    recordHealth: (signal): ProductionOperationsResult<OperationsHealthSignal> => {
      const validation = validateOperationsHealthSignal(signal, resolvedPolicy);
      const errors = [...validateProductionOperationsPolicy(resolvedPolicy).errors, ...validation.errors];
      if (healthSignals.some((item) => item.signalId === signal.signalId)) errors.push(createProductionOperationsError('OPERATIONS_SIGNAL_DUPLICATE', 'Health signal already exists.'));
      if (errors.length > 0) return fail(signal.signalId, 'operations.health.blocked', signal.observedAt, 'Health signal blocked.', errors);
      const stored = Object.freeze({
        ...signal,
        sourceRefs: Object.freeze([...signal.sourceRefs]),
        metadata: createProductionOperationsMetadata(signal.metadata),
      });
      healthSignals = Object.freeze([...healthSignals, cloneHealthSignal(stored)].sort((left, right) => left.signalId.localeCompare(right.signalId)));
      const event = eventFor(signal.signalId, 'operations.health.recorded', signal.observedAt, 'Production health signal recorded.');
      appendEvent(event);
      return result({ value: cloneHealthSignal(stored), values: Object.freeze([cloneHealthSignal(stored)]), auditEvents: Object.freeze([event]) });
    },
    declareDegradedMode: (request): ProductionOperationsResult<OperationsDegradedModeRecord> => {
      const validation = validateOperationsDegradedModeRequest(request, resolvedPolicy);
      const errors = [...validation.errors, ...runbookErrors(request.requiredRunbookIds)];
      if (degradedModes.filter((mode) => mode.status === 'active').length >= resolvedPolicy.maxActiveDegradedModes) errors.push(createProductionOperationsError('OPERATIONS_DEGRADED_MODE_LIMIT_REACHED', 'Active degraded mode limit reached.'));
      if (degradedModes.some((mode) => mode.modeId === request.modeId && mode.status === 'active')) errors.push(createProductionOperationsError('OPERATIONS_DEGRADED_MODE_DUPLICATE', 'Degraded mode is already active.'));
      if (errors.length > 0) return fail(request.modeId, 'operations.degraded.blocked', request.startedAt, 'Degraded mode declaration blocked.', errors);
      const record: OperationsDegradedModeRecord = Object.freeze({
        schemaVersion: PRODUCTION_OPERATIONS_SCHEMA_VERSION,
        modeId: request.modeId,
        componentId: request.componentId,
        status: 'active',
        reason: request.reason,
        severity: request.severity,
        startedAt: request.startedAt,
        disabledOperations: Object.freeze([...request.disabledOperations]),
        requiredRunbookIds: Object.freeze([...request.requiredRunbookIds]),
        metadata: createProductionOperationsMetadata(request.metadata),
      });
      const recordValidation = validateOperationsDegradedModeRecord(record, resolvedPolicy);
      if (!recordValidation.valid) return fail(request.modeId, 'operations.degraded.blocked', request.startedAt, 'Degraded mode validation blocked.', recordValidation.errors);
      storeDegradedMode(record);
      const event = eventFor(record.modeId, 'operations.degraded.started', record.startedAt, 'Production degraded mode declared.');
      appendEvent(event);
      return result({ value: cloneDegradedMode(record), values: Object.freeze([cloneDegradedMode(record)]), auditEvents: Object.freeze([event]) });
    },
    resolveDegradedMode: (modeId, timestamp): ProductionOperationsResult<OperationsDegradedModeRecord> => {
      const current = degradedModes.find((mode) => mode.modeId === modeId);
      const errors: ProductionOperationsError[] = [];
      if (current === undefined) errors.push(createProductionOperationsError('OPERATIONS_DEGRADED_MODE_NOT_FOUND', 'Degraded mode was not found.'));
      if (!isStrictOperationsTimestamp(timestamp)) errors.push(createProductionOperationsError('OPERATIONS_TIMESTAMP_INVALID', 'timestamp must be canonical ISO.'));
      if (current !== undefined && current.status !== 'active') errors.push(createProductionOperationsError('OPERATIONS_DEGRADED_MODE_INVALID_STATE', 'Only active degraded modes can be resolved.'));
      if (current === undefined || errors.length > 0) return fail(modeId, 'operations.degraded.blocked', timestamp, 'Degraded mode resolution blocked.', errors);
      const resolved = Object.freeze({ ...current, status: 'resolved' as const, resolvedAt: timestamp });
      storeDegradedMode(resolved);
      const event = eventFor(modeId, 'operations.degraded.resolved', timestamp, 'Production degraded mode resolved.');
      appendEvent(event);
      return result({ value: cloneDegradedMode(resolved), values: Object.freeze([cloneDegradedMode(resolved)]), auditEvents: Object.freeze([event]) });
    },
    planGracefulShutdown: (request): ProductionOperationsResult<OperationsGracefulShutdownPlan> => {
      const validation = validateOperationsGracefulShutdownRequest(request);
      const blockedExecutionIds = Object.freeze(request.activeExecutions
        .filter((execution) => isActiveExecutionStatus(execution.status) && execution.checkpointId === undefined)
        .map((execution) => execution.executionId));
      const errors: ProductionOperationsError[] = [...validation.errors];
      if (blockedExecutionIds.length > 0) errors.push(createProductionOperationsError('OPERATIONS_SHUTDOWN_CHECKPOINT_REQUIRED', 'Active executions cannot be interrupted without checkpoint.'));
      const plan: OperationsGracefulShutdownPlan = Object.freeze({
        schemaVersion: PRODUCTION_OPERATIONS_SCHEMA_VERSION,
        planId: deterministicGracefulShutdownPlanId(request.requestId),
        requestId: request.requestId,
        status: errors.length === 0 ? 'ready' : 'blocked',
        strategy: request.strategy,
        canProceed: errors.length === 0,
        reason: request.reason,
        steps: shutdownSteps(request),
        blockedExecutionIds,
        createdAt: safeTimestamp(request.requestedAt),
        metadata: createProductionOperationsMetadata(request.metadata),
      });
      shutdownPlans = Object.freeze([...shutdownPlans.filter((item) => item.planId !== plan.planId), cloneShutdownPlan(plan)].sort((left, right) => left.planId.localeCompare(right.planId)));
      const event = eventFor(plan.planId, plan.status === 'ready' ? 'operations.shutdown.planned' : 'operations.shutdown.blocked', request.requestedAt, plan.status === 'ready' ? 'Graceful shutdown plan created.' : 'Graceful shutdown plan blocked.');
      appendEvent(event);
      return result({ ok: plan.status === 'ready', value: cloneShutdownPlan(plan), values: Object.freeze([cloneShutdownPlan(plan)]), errors, auditEvents: Object.freeze([event]) });
    },
    planStartupRecovery: (request): ProductionOperationsResult<OperationsStartupRecoveryPlan> => {
      const validation = validateOperationsStartupRecoveryRequest(request, resolvedPolicy);
      const actions = recoveryActions(request);
      const blockedExecutionIds = Object.freeze(request.executions
        .filter((execution) => isActiveExecutionStatus(execution.status) && execution.checkpointId === undefined)
        .map((execution) => execution.executionId));
      const errors: ProductionOperationsError[] = [...validation.errors];
      if (blockedExecutionIds.length > 0) errors.push(createProductionOperationsError('OPERATIONS_RECOVERY_CHECKPOINT_REQUIRED', 'Active executions without checkpoint require inspection before startup recovery.'));
      const plan: OperationsStartupRecoveryPlan = Object.freeze({
        schemaVersion: PRODUCTION_OPERATIONS_SCHEMA_VERSION,
        planId: deterministicStartupRecoveryPlanId(request.requestId),
        requestId: request.requestId,
        status: errors.length > 0 ? 'blocked' : actions.length === 0 ? 'noop' : 'ready',
        actions,
        blockedExecutionIds,
        createdAt: safeTimestamp(request.observedAt),
        metadata: createProductionOperationsMetadata(request.metadata),
      });
      recoveryPlans = Object.freeze([...recoveryPlans.filter((item) => item.planId !== plan.planId), cloneRecoveryPlan(plan)].sort((left, right) => left.planId.localeCompare(right.planId)));
      const event = eventFor(plan.planId, plan.status === 'blocked' ? 'operations.startup_recovery.blocked' : 'operations.startup_recovery.planned', request.observedAt, plan.status === 'blocked' ? 'Startup recovery plan blocked.' : 'Startup recovery plan created.');
      appendEvent(event);
      return result({ ok: plan.status !== 'blocked', value: cloneRecoveryPlan(plan), values: Object.freeze([cloneRecoveryPlan(plan)]), errors, auditEvents: Object.freeze([event]) });
    },
    buildMetricsSnapshot: (snapshotId, timestamp): ProductionOperationsResult<OperationalMetricsSnapshot> => {
      const errors: ProductionOperationsError[] = [];
      if (snapshotId.trim().length === 0) errors.push(createProductionOperationsError('OPERATIONS_METRICS_SNAPSHOT_ID_INVALID', 'snapshotId is required.'));
      if (!isStrictOperationsTimestamp(timestamp)) errors.push(createProductionOperationsError('OPERATIONS_TIMESTAMP_INVALID', 'timestamp must be canonical ISO.'));
      if (metricsSnapshots.some((snapshot) => snapshot.snapshotId === snapshotId)) errors.push(createProductionOperationsError('OPERATIONS_METRICS_SNAPSHOT_DUPLICATE', 'Metrics snapshot already exists.'));
      if (errors.length > 0) return fail(snapshotId, 'operations.metrics.snapshot.created', timestamp, 'Metrics snapshot blocked.', errors);
      const snapshot: OperationalMetricsSnapshot = Object.freeze({
        schemaVersion: PRODUCTION_OPERATIONS_SCHEMA_VERSION,
        snapshotId,
        status: deriveStatus(),
        generatedAt: timestamp,
        health: countHealth(),
        counts: operationCounts(),
        metadata: createProductionOperationsMetadata({ controlPlaneOnly: true }),
      });
      metricsSnapshots = Object.freeze([...metricsSnapshots, cloneMetricsSnapshot(snapshot)].sort((left, right) => left.snapshotId.localeCompare(right.snapshotId)));
      const event = eventFor(snapshotId, 'operations.metrics.snapshot.created', timestamp, 'Operational metrics snapshot created.');
      appendEvent(event);
      return result({ value: cloneMetricsSnapshot(snapshot), values: Object.freeze([cloneMetricsSnapshot(snapshot)]), auditEvents: Object.freeze([event]) });
    },
    raiseAlert: (request): ProductionOperationsResult<OperationsAlertRecord> => {
      const validation = validateOperationsAlertRequest(request, resolvedPolicy);
      const errors: ProductionOperationsError[] = [...validation.errors];
      if (alerts.some((alert) => alert.alertId === request.alertId)) errors.push(createProductionOperationsError('OPERATIONS_ALERT_DUPLICATE', 'Alert already exists.'));
      if (healthSignals.every((signal) => signal.signalId !== request.signalId)) errors.push(createProductionOperationsError('OPERATIONS_SIGNAL_NOT_FOUND', 'Alert source signal was not found.'));
      if (request.runbookId !== undefined && activeRunbook(request.runbookId) === undefined) errors.push(createProductionOperationsError('OPERATIONS_RUNBOOK_NOT_ACTIVE', 'Alert runbook is not registered as active.'));
      if (errors.length > 0) return fail(request.alertId, 'operations.alert.blocked', request.triggeredAt, 'Alert blocked.', errors);
      const alert: OperationsAlertRecord = Object.freeze({
        schemaVersion: PRODUCTION_OPERATIONS_SCHEMA_VERSION,
        alertId: request.alertId,
        signalId: request.signalId,
        componentId: request.componentId,
        status: 'open',
        severity: request.severity,
        safeSummary: request.safeSummary,
        triggeredAt: request.triggeredAt,
        ...(request.runbookId === undefined ? {} : { runbookId: request.runbookId }),
        metadata: createProductionOperationsMetadata(request.metadata),
      });
      storeAlert(alert);
      const event = eventFor(alert.alertId, 'operations.alert.raised', alert.triggeredAt, 'Production alert raised.');
      appendEvent(event);
      return result({ value: cloneAlert(alert), values: Object.freeze([cloneAlert(alert)]), auditEvents: Object.freeze([event]) });
    },
    acknowledgeAlert: (alertId, timestamp, ownerId): ProductionOperationsResult<OperationsAlertRecord> => {
      const current = alerts.find((alert) => alert.alertId === alertId);
      const errors: ProductionOperationsError[] = [];
      if (current === undefined) errors.push(createProductionOperationsError('OPERATIONS_ALERT_NOT_FOUND', 'Alert was not found.'));
      if (!isStrictOperationsTimestamp(timestamp)) errors.push(createProductionOperationsError('OPERATIONS_TIMESTAMP_INVALID', 'timestamp must be canonical ISO.'));
      if (ownerId.trim().length === 0) errors.push(createProductionOperationsError('OPERATIONS_ALERT_OWNER_INVALID', 'ownerId is required.'));
      if (current !== undefined && current.status !== 'open') errors.push(createProductionOperationsError('OPERATIONS_ALERT_INVALID_STATE', 'Only open alerts can be acknowledged.'));
      if (current === undefined || errors.length > 0) return fail(alertId, 'operations.alert.blocked', timestamp, 'Alert acknowledgement blocked.', errors);
      const acknowledged = Object.freeze({ ...current, status: 'acknowledged' as const, acknowledgedAt: timestamp, acknowledgedBy: ownerId });
      storeAlert(acknowledged);
      const event = eventFor(alertId, 'operations.alert.acknowledged', timestamp, 'Production alert acknowledged.');
      appendEvent(event);
      return result({ value: cloneAlert(acknowledged), values: Object.freeze([cloneAlert(acknowledged)]), auditEvents: Object.freeze([event]) });
    },
    resolveAlert: (alertId, timestamp): ProductionOperationsResult<OperationsAlertRecord> => {
      const current = alerts.find((alert) => alert.alertId === alertId);
      const errors: ProductionOperationsError[] = [];
      if (current === undefined) errors.push(createProductionOperationsError('OPERATIONS_ALERT_NOT_FOUND', 'Alert was not found.'));
      if (!isStrictOperationsTimestamp(timestamp)) errors.push(createProductionOperationsError('OPERATIONS_TIMESTAMP_INVALID', 'timestamp must be canonical ISO.'));
      if (current !== undefined && current.status === 'resolved') errors.push(createProductionOperationsError('OPERATIONS_ALERT_INVALID_STATE', 'Alert is already resolved.'));
      if (current === undefined || errors.length > 0) return fail(alertId, 'operations.alert.blocked', timestamp, 'Alert resolution blocked.', errors);
      const resolved = Object.freeze({ ...current, status: 'resolved' as const, resolvedAt: timestamp });
      storeAlert(resolved);
      const event = eventFor(alertId, 'operations.alert.resolved', timestamp, 'Production alert resolved.');
      appendEvent(event);
      return result({ value: cloneAlert(resolved), values: Object.freeze([cloneAlert(resolved)]), auditEvents: Object.freeze([event]) });
    },
    openIncident: (request): ProductionOperationsResult<OperationsIncidentRecord> => {
      const validation = validateOperationsIncidentRequest(request, resolvedPolicy);
      const errors: ProductionOperationsError[] = [...validation.errors];
      if (incidents.some((incident) => incident.incidentId === request.incidentId)) errors.push(createProductionOperationsError('OPERATIONS_INCIDENT_DUPLICATE', 'Incident already exists.'));
      for (const alertId of request.relatedAlertIds) {
        if (alerts.every((alert) => alert.alertId !== alertId)) errors.push(createProductionOperationsError('OPERATIONS_ALERT_NOT_FOUND', `Related alert ${alertId} was not found.`));
      }
      if (request.runbookId !== undefined && activeRunbook(request.runbookId) === undefined) errors.push(createProductionOperationsError('OPERATIONS_RUNBOOK_NOT_ACTIVE', 'Incident runbook is not registered as active.'));
      if (errors.length > 0) return fail(request.incidentId, 'operations.incident.blocked', request.openedAt, 'Incident open blocked.', errors);
      const incident: OperationsIncidentRecord = Object.freeze({
        schemaVersion: PRODUCTION_OPERATIONS_SCHEMA_VERSION,
        incidentId: request.incidentId,
        title: request.title,
        status: 'open',
        severity: request.severity,
        openedAt: request.openedAt,
        relatedAlertIds: Object.freeze([...request.relatedAlertIds]),
        safeSummary: request.safeSummary,
        ...(request.runbookId === undefined ? {} : { runbookId: request.runbookId }),
        metadata: createProductionOperationsMetadata(request.metadata),
      });
      storeIncident(incident);
      const event = eventFor(incident.incidentId, 'operations.incident.opened', incident.openedAt, 'Production incident opened.');
      appendEvent(event);
      return result({ value: cloneIncident(incident), values: Object.freeze([cloneIncident(incident)]), auditEvents: Object.freeze([event]) });
    },
    resolveIncident: (incidentId, timestamp, resolutionSummary): ProductionOperationsResult<OperationsIncidentRecord> => {
      const current = incidents.find((incident) => incident.incidentId === incidentId);
      const errors: ProductionOperationsError[] = [];
      if (current === undefined) errors.push(createProductionOperationsError('OPERATIONS_INCIDENT_NOT_FOUND', 'Incident was not found.'));
      if (!isStrictOperationsTimestamp(timestamp)) errors.push(createProductionOperationsError('OPERATIONS_TIMESTAMP_INVALID', 'timestamp must be canonical ISO.'));
      if (resolutionSummary.trim().length === 0) errors.push(createProductionOperationsError('OPERATIONS_RESOLUTION_SUMMARY_INVALID', 'resolutionSummary is required.'));
      if (current !== undefined && current.status === 'resolved') errors.push(createProductionOperationsError('OPERATIONS_INCIDENT_INVALID_STATE', 'Incident is already resolved.'));
      if (current === undefined || errors.length > 0) return fail(incidentId, 'operations.incident.blocked', timestamp, 'Incident resolution blocked.', errors);
      const resolved = Object.freeze({ ...current, status: 'resolved' as const, resolvedAt: timestamp, resolutionSummary });
      storeIncident(resolved);
      const event = eventFor(incidentId, 'operations.incident.resolved', timestamp, 'Production incident resolved.');
      appendEvent(event);
      return result({ value: cloneIncident(resolved), values: Object.freeze([cloneIncident(resolved)]), auditEvents: Object.freeze([event]) });
    },
    createBackupPlan: (request): ProductionOperationsResult<OperationsBackupPlan> => {
      const validation = validateOperationsBackupPlanRequest(request);
      const errors: ProductionOperationsError[] = [...validation.errors];
      if (backupPlans.some((plan) => plan.planId === request.planId)) errors.push(createProductionOperationsError('OPERATIONS_BACKUP_PLAN_DUPLICATE', 'Backup plan already exists.'));
      if (errors.length > 0) return fail(request.planId, 'operations.backup.blocked', request.createdAt, 'Backup plan blocked.', errors);
      const plan: OperationsBackupPlan = Object.freeze({
        ...request,
        schemaVersion: PRODUCTION_OPERATIONS_SCHEMA_VERSION,
        status: 'planned',
        metadata: createProductionOperationsMetadata(request.metadata),
      });
      const planValidation = validateOperationsBackupPlan(plan);
      if (!planValidation.valid) return fail(request.planId, 'operations.backup.blocked', request.createdAt, 'Backup plan validation blocked.', planValidation.errors);
      backupPlans = Object.freeze([...backupPlans, cloneBackupPlan(plan)].sort((left, right) => left.planId.localeCompare(right.planId)));
      const event = eventFor(plan.planId, 'operations.backup.planned', plan.createdAt, 'Backup strategy planned.');
      appendEvent(event);
      return result({ value: cloneBackupPlan(plan), values: Object.freeze([cloneBackupPlan(plan)]), auditEvents: Object.freeze([event]) });
    },
    createRestorePlan: (request): ProductionOperationsResult<OperationsRestorePlan> => {
      const validation = validateOperationsRestorePlanRequest(request, resolvedPolicy);
      const errors: ProductionOperationsError[] = [...validation.errors];
      if (restorePlans.some((plan) => plan.planId === request.planId)) errors.push(createProductionOperationsError('OPERATIONS_RESTORE_PLAN_DUPLICATE', 'Restore plan already exists.'));
      if (backupPlans.every((plan) => plan.planId !== request.backupPlanId)) errors.push(createProductionOperationsError('OPERATIONS_BACKUP_PLAN_NOT_FOUND', 'Backup plan was not found.'));
      if (errors.length > 0) return fail(request.planId, 'operations.restore.blocked', request.requestedAt, 'Restore plan blocked.', errors);
      const plan: OperationsRestorePlan = Object.freeze({
        ...request,
        schemaVersion: PRODUCTION_OPERATIONS_SCHEMA_VERSION,
        status: 'planned',
        metadata: createProductionOperationsMetadata(request.metadata),
      });
      const planValidation = validateOperationsRestorePlan(plan, resolvedPolicy);
      if (!planValidation.valid) return fail(request.planId, 'operations.restore.blocked', request.requestedAt, 'Restore plan validation blocked.', planValidation.errors);
      restorePlans = Object.freeze([...restorePlans, cloneRestorePlan(plan)].sort((left, right) => left.planId.localeCompare(right.planId)));
      const event = eventFor(plan.planId, 'operations.restore.planned', plan.requestedAt, 'Restore strategy planned with dry-run requirement.');
      appendEvent(event);
      return result({ value: cloneRestorePlan(plan), values: Object.freeze([cloneRestorePlan(plan)]), auditEvents: Object.freeze([event]) });
    },
    recordDisasterRecoveryTest: (test): ProductionOperationsResult<OperationsDisasterRecoveryTest> => {
      const validation = validateOperationsDisasterRecoveryTest(test, resolvedPolicy);
      const errors: ProductionOperationsError[] = [...validation.errors];
      if (drTests.some((item) => item.testId === test.testId)) errors.push(createProductionOperationsError('OPERATIONS_DR_TEST_DUPLICATE', 'DR test already exists.'));
      if (backupPlans.every((plan) => plan.planId !== test.backupPlanId)) errors.push(createProductionOperationsError('OPERATIONS_BACKUP_PLAN_NOT_FOUND', 'Backup plan was not found.'));
      if (restorePlans.every((plan) => plan.planId !== test.restorePlanId)) errors.push(createProductionOperationsError('OPERATIONS_RESTORE_PLAN_NOT_FOUND', 'Restore plan was not found.'));
      if (errors.length > 0) return fail(test.testId, 'operations.dr_test.blocked', test.testedAt, 'DR test record blocked.', errors);
      const stored = Object.freeze({
        ...test,
        evidenceRefs: Object.freeze([...test.evidenceRefs]),
        metadata: createProductionOperationsMetadata(test.metadata),
      });
      drTests = Object.freeze([...drTests, cloneDrTest(stored)].sort((left, right) => left.testId.localeCompare(right.testId)));
      const event = eventFor(stored.testId, 'operations.dr_test.recorded', stored.testedAt, 'Disaster recovery test metadata recorded.');
      appendEvent(event);
      return result({ value: cloneDrTest(stored), values: Object.freeze([cloneDrTest(stored)]), auditEvents: Object.freeze([event]) });
    },
    getRunbook: (runbookId): OperationsRunbook | undefined => {
      const runbook = runbooks.find((item) => item.runbookId === runbookId);
      return runbook === undefined ? undefined : cloneRunbook(runbook);
    },
    getHealthSignal: (signalId): OperationsHealthSignal | undefined => {
      const signal = healthSignals.find((item) => item.signalId === signalId);
      return signal === undefined ? undefined : cloneHealthSignal(signal);
    },
    getDegradedMode: (modeId): OperationsDegradedModeRecord | undefined => {
      const mode = degradedModes.find((item) => item.modeId === modeId);
      return mode === undefined ? undefined : cloneDegradedMode(mode);
    },
    getShutdownPlan: (planId): OperationsGracefulShutdownPlan | undefined => {
      const plan = shutdownPlans.find((item) => item.planId === planId);
      return plan === undefined ? undefined : cloneShutdownPlan(plan);
    },
    getStartupRecoveryPlan: (planId): OperationsStartupRecoveryPlan | undefined => {
      const plan = recoveryPlans.find((item) => item.planId === planId);
      return plan === undefined ? undefined : cloneRecoveryPlan(plan);
    },
    getMetricsSnapshot: (snapshotId): OperationalMetricsSnapshot | undefined => {
      const snapshot = metricsSnapshots.find((item) => item.snapshotId === snapshotId);
      return snapshot === undefined ? undefined : cloneMetricsSnapshot(snapshot);
    },
    getAlert: (alertId): OperationsAlertRecord | undefined => {
      const alert = alerts.find((item) => item.alertId === alertId);
      return alert === undefined ? undefined : cloneAlert(alert);
    },
    getIncident: (incidentId): OperationsIncidentRecord | undefined => {
      const incident = incidents.find((item) => item.incidentId === incidentId);
      return incident === undefined ? undefined : cloneIncident(incident);
    },
    getBackupPlan: (planId): OperationsBackupPlan | undefined => {
      const plan = backupPlans.find((item) => item.planId === planId);
      return plan === undefined ? undefined : cloneBackupPlan(plan);
    },
    getRestorePlan: (planId): OperationsRestorePlan | undefined => {
      const plan = restorePlans.find((item) => item.planId === planId);
      return plan === undefined ? undefined : cloneRestorePlan(plan);
    },
    getDisasterRecoveryTest: (testId): OperationsDisasterRecoveryTest | undefined => {
      const test = drTests.find((item) => item.testId === testId);
      return test === undefined ? undefined : cloneDrTest(test);
    },
    listAuditEvents: (subjectId): readonly ProductionOperationsAuditEvent[] => {
      const filtered = subjectId === undefined ? auditEvents : auditEvents.filter((event) => event.subjectId === subjectId);
      return Object.freeze(filtered.map((event) => structuredClone(event) as ProductionOperationsAuditEvent));
    },
    clear: (timestamp): ProductionOperationsResult => {
      healthSignals = Object.freeze([] as OperationsHealthSignal[]);
      degradedModes = Object.freeze([] as OperationsDegradedModeRecord[]);
      shutdownPlans = Object.freeze([] as OperationsGracefulShutdownPlan[]);
      recoveryPlans = Object.freeze([] as OperationsStartupRecoveryPlan[]);
      metricsSnapshots = Object.freeze([] as OperationalMetricsSnapshot[]);
      alerts = Object.freeze([] as OperationsAlertRecord[]);
      incidents = Object.freeze([] as OperationsIncidentRecord[]);
      backupPlans = Object.freeze([] as OperationsBackupPlan[]);
      restorePlans = Object.freeze([] as OperationsRestorePlan[]);
      drTests = Object.freeze([] as OperationsDisasterRecoveryTest[]);
      runbooks = Object.freeze([] as OperationsRunbook[]);
      const event = eventFor('operations.clear', 'operations.state.cleared', timestamp, 'Production operations state cleared.');
      appendEvent(event);
      return result({ auditEvents: Object.freeze([event]) });
    },
  });

  return service;
};
