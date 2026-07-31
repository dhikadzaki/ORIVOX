import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  PRODUCTION_OPERATIONS_SCHEMA_VERSION,
  createProductionOperationsMetadata,
  createProductionOperationsPolicy,
  createProductionOperationsService,
  deterministicGracefulShutdownPlanId,
  deterministicStartupRecoveryPlanId,
  validateProductionOperationsPolicy,
  type OperationsExecutionRef,
  type OperationsHealthSignal,
  type OperationsRunbook,
} from '../../src/ai/index.js';

const T0 = '2026-01-01T00:00:00.000Z';
const T1 = '2026-01-01T00:01:00.000Z';
const T2 = '2026-01-01T00:02:00.000Z';
const T3 = '2026-01-01T00:03:00.000Z';
const T4 = '2026-01-01T00:04:00.000Z';

const runbook = (overrides: Partial<OperationsRunbook> = {}): OperationsRunbook => ({
  schemaVersion: PRODUCTION_OPERATIONS_SCHEMA_VERSION,
  runbookId: 'runbook.critical.ops',
  title: 'Critical operations runbook',
  status: 'active',
  appliesTo: ['provider', 'durable_execution'],
  triggers: ['error', 'critical'],
  steps: [{
    stepId: 'step.health',
    title: 'Record health',
    operation: 'record_health',
    safeAction: 'Record a production health signal from implemented observability metadata.',
    expectedOutcome: 'Health status is available for metrics and alerting.',
    metadata: createProductionOperationsMetadata(),
  }, {
    stepId: 'step.incident',
    title: 'Open incident',
    operation: 'open_incident',
    safeAction: 'Open an incident record linked to the critical alert.',
    expectedOutcome: 'Incident metadata is tracked without executing remediation.',
    metadata: createProductionOperationsMetadata(),
  }],
  verifiedAt: T0,
  metadata: createProductionOperationsMetadata({ test: true }),
  ...overrides,
});

const healthSignal = (overrides: Partial<OperationsHealthSignal> = {}): OperationsHealthSignal => ({
  schemaVersion: PRODUCTION_OPERATIONS_SCHEMA_VERSION,
  signalId: 'health.provider.001',
  componentId: 'provider.router',
  componentKind: 'provider',
  status: 'degraded',
  severity: 'warning',
  observedAt: T1,
  safeSummary: 'Provider router latency is above the warning threshold.',
  sourceRefs: ['metrics.provider.router'],
  metadata: createProductionOperationsMetadata(),
  ...overrides,
});

const executionRef = (overrides: Partial<OperationsExecutionRef> = {}): OperationsExecutionRef => ({
  executionId: 'durable.execution.001',
  status: 'running',
  updatedAt: T1,
  metadata: createProductionOperationsMetadata(),
  ...overrides,
});

describe('Production Operations and Reliability', () => {
  it('records health, degraded mode, and operational metrics', () => {
    const policy = createProductionOperationsPolicy({ maxActiveDegradedModes: 2 });
    const service = createProductionOperationsService(policy);
    assert.equal(validateProductionOperationsPolicy(policy).valid, true);
    assert.equal(service.registerRunbook(runbook()).ok, true);

    const recorded = service.recordHealth(healthSignal());
    assert.equal(recorded.ok, true);
    assert.equal(recorded.value?.status, 'degraded');

    const degraded = service.declareDegradedMode({
      modeId: 'degraded.provider.router',
      componentId: 'provider.router',
      reason: 'Provider router is using fallback policy.',
      severity: 'warning',
      startedAt: T1,
      disabledOperations: ['plan_restore'],
      requiredRunbookIds: ['runbook.critical.ops'],
      metadata: createProductionOperationsMetadata(),
    });
    assert.equal(degraded.ok, true);
    assert.equal(degraded.value?.status, 'active');

    const metrics = service.buildMetricsSnapshot('operations.metrics.001', T2);
    assert.equal(metrics.ok, true);
    assert.equal(metrics.value?.status, 'degraded');
    assert.equal(metrics.value?.health.degraded, 1);
    assert.equal(metrics.value?.counts.activeDegradedModes, 1);
  });

  it('blocks graceful shutdown for active executions without checkpoints', () => {
    const service = createProductionOperationsService();
    const blocked = service.planGracefulShutdown({
      requestId: 'shutdown.blocked',
      reason: 'Operator requested controlled shutdown.',
      requestedAt: T1,
      strategy: 'checkpoint_then_stop',
      activeExecutions: [executionRef()],
      requiredCheckpoint: true,
      stopAcceptingNewWork: true,
      metadata: createProductionOperationsMetadata(),
    });

    assert.equal(blocked.ok, false);
    assert.equal(blocked.value?.status, 'blocked');
    assert.deepEqual(blocked.value?.blockedExecutionIds, ['durable.execution.001']);
    assert.equal(blocked.errors.some((error) => error.code === 'OPERATIONS_SHUTDOWN_CHECKPOINT_REQUIRED'), true);
    assert.equal(blocked.value?.steps.some((step) => step.kind === 'wait_for_checkpoint'), true);

    const ready = service.planGracefulShutdown({
      requestId: 'shutdown.ready',
      reason: 'Operator requested controlled shutdown after checkpoint.',
      requestedAt: T2,
      strategy: 'checkpoint_then_stop',
      activeExecutions: [executionRef({ checkpointId: 'durable.checkpoint.001' })],
      requiredCheckpoint: true,
      stopAcceptingNewWork: true,
      metadata: createProductionOperationsMetadata(),
    });
    assert.equal(ready.ok, true);
    assert.equal(ready.value?.planId, deterministicGracefulShutdownPlanId('shutdown.ready'));
    assert.equal(ready.value?.canProceed, true);
    assert.equal(ready.value?.steps.some((step) => step.kind === 'drain_execution'), true);
  });

  it('plans startup recovery without mutating executions', () => {
    const service = createProductionOperationsService();
    const planned = service.planStartupRecovery({
      requestId: 'startup.recovery.ready',
      observedAt: T1,
      executions: [
        executionRef({ executionId: 'durable.execution.running', checkpointId: 'durable.checkpoint.running' }),
        executionRef({ executionId: 'durable.execution.queued', status: 'queued' }),
        executionRef({ executionId: 'durable.execution.done', status: 'completed' }),
      ],
      startupMarkerRefs: ['startup.marker.001'],
      metadata: createProductionOperationsMetadata(),
    });

    assert.equal(planned.ok, true);
    assert.equal(planned.value?.planId, deterministicStartupRecoveryPlanId('startup.recovery.ready'));
    assert.deepEqual(planned.value?.actions.map((action) => action.actionType), ['resume_from_checkpoint', 'requeue_pending', 'no_action']);

    const blocked = service.planStartupRecovery({
      requestId: 'startup.recovery.blocked',
      observedAt: T2,
      executions: [executionRef({ executionId: 'durable.execution.uncheckpointed' })],
      startupMarkerRefs: ['startup.marker.002'],
      metadata: createProductionOperationsMetadata(),
    });
    assert.equal(blocked.ok, false);
    assert.equal(blocked.value?.status, 'blocked');
    assert.equal(blocked.errors.some((error) => error.code === 'OPERATIONS_RECOVERY_CHECKPOINT_REQUIRED'), true);
  });

  it('requires runbooks for critical alerts and links incidents to alerts', () => {
    const service = createProductionOperationsService();
    assert.equal(service.registerRunbook(runbook()).ok, true);
    assert.equal(service.recordHealth(healthSignal({ status: 'unhealthy', severity: 'critical' })).ok, true);

    const missingRunbook = service.raiseAlert({
      alertId: 'alert.provider.missing.runbook',
      signalId: 'health.provider.001',
      componentId: 'provider.router',
      severity: 'critical',
      safeSummary: 'Provider router is unhealthy.',
      triggeredAt: T2,
      metadata: createProductionOperationsMetadata(),
    });
    assert.equal(missingRunbook.ok, false);
    assert.equal(missingRunbook.errors.some((error) => error.code === 'OPERATIONS_CRITICAL_RUNBOOK_REQUIRED'), true);

    const alert = service.raiseAlert({
      alertId: 'alert.provider.critical',
      signalId: 'health.provider.001',
      componentId: 'provider.router',
      severity: 'critical',
      safeSummary: 'Provider router is unhealthy.',
      triggeredAt: T2,
      runbookId: 'runbook.critical.ops',
      metadata: createProductionOperationsMetadata(),
    });
    assert.equal(alert.ok, true);
    assert.equal(service.acknowledgeAlert('alert.provider.critical', T3, 'operator.001').value?.status, 'acknowledged');

    const incident = service.openIncident({
      incidentId: 'incident.provider.critical',
      title: 'Provider router critical incident',
      severity: 'critical',
      openedAt: T3,
      relatedAlertIds: ['alert.provider.critical'],
      safeSummary: 'Critical provider alert is under incident management.',
      runbookId: 'runbook.critical.ops',
      metadata: createProductionOperationsMetadata(),
    });
    assert.equal(incident.ok, true);
    assert.equal(service.resolveIncident('incident.provider.critical', T4, 'Fallback stabilized and alert was reviewed.').value?.status, 'resolved');
  });

  it('records backup, restore, DR test metadata, and defensive runbook reads', () => {
    const service = createProductionOperationsService();
    service.registerRunbook(runbook());

    const backup = service.createBackupPlan({
      planId: 'backup.workspace.daily',
      resourceId: 'workspace.primary',
      scope: 'workspace',
      schedule: 'daily',
      retentionDays: 14,
      storageRef: 'backup.storage.workspace.primary',
      createdAt: T1,
      metadata: createProductionOperationsMetadata(),
    });
    assert.equal(backup.ok, true);

    const restore = service.createRestorePlan({
      planId: 'restore.workspace.dryrun',
      backupPlanId: 'backup.workspace.daily',
      targetResourceId: 'workspace.primary',
      requestedAt: T2,
      dryRunRequired: true,
      metadata: createProductionOperationsMetadata(),
    });
    assert.equal(restore.ok, true);

    const dr = service.recordDisasterRecoveryTest({
      schemaVersion: PRODUCTION_OPERATIONS_SCHEMA_VERSION,
      testId: 'dr.workspace.restore.001',
      backupPlanId: 'backup.workspace.daily',
      restorePlanId: 'restore.workspace.dryrun',
      status: 'passed',
      scenario: 'Workspace restore dry-run from metadata backup.',
      testedAt: T3,
      safeSummary: 'DR test confirmed restore plan metadata is complete.',
      evidenceRefs: ['dr.evidence.workspace.001'],
      metadata: createProductionOperationsMetadata(),
    });
    assert.equal(dr.ok, true);

    const read = service.getRunbook('runbook.critical.ops');
    assert(read);
    (read as { title: string }).title = 'mutated';
    assert.equal(service.getRunbook('runbook.critical.ops')?.title, 'Critical operations runbook');
  });
});
