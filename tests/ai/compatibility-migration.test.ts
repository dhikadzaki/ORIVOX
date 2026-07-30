import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  COMPATIBILITY_SCHEMA_VERSION,
  createCompatibilityMetadata,
  createCompatibilityMigrationRegistry,
  createCompatibilityMigrationService,
  createCompatibilityPolicy,
  deterministicMigrationDryRunId,
  deterministicMigrationLockId,
  deterministicMigrationPlanId,
  validateCompatibilityPolicy,
  type MigrationRequest,
  type MigrationStep,
} from '../../src/ai/index.js';

const T0 = '2026-01-01T00:00:00.000Z';
const T1 = '2026-01-01T00:01:00.000Z';
const T2 = '2026-01-01T00:02:00.000Z';
const T3 = '2026-01-01T00:03:00.000Z';

const request = (overrides: Partial<MigrationRequest> = {}): MigrationRequest => ({
  requestId: 'migration.request.001',
  domain: 'session',
  resourceId: 'session.001',
  fromVersion: '0.9',
  toVersion: '1.0',
  timestamp: T0,
  metadata: createCompatibilityMetadata({ test: true }),
  ...overrides,
});

const customStep = (overrides: Partial<MigrationStep> = {}): MigrationStep => ({
  schemaVersion: COMPATIBILITY_SCHEMA_VERSION,
  migrationId: 'migration.session.1-0.to.1-1',
  domain: 'session',
  fromVersion: '1.0',
  toVersion: '1.1',
  title: 'Session 1.1 migration',
  description: 'Plan migration to session schema 1.1.',
  riskLevel: 'medium',
  destructive: false,
  requiresApproval: false,
  requiresLock: true,
  preservesVerifiedKnowledge: true,
  metadata: createCompatibilityMetadata(),
  ...overrides,
});

describe('Compatibility and Migration Framework', () => {
  it('registers migration steps, finds chained paths, and returns defensive copies', () => {
    const registry = createCompatibilityMigrationRegistry([]);
    assert.equal(registry.register(customStep()).ok, true);
    assert.equal(registry.register(customStep({ migrationId: 'migration.session.1-1.to.1-2', fromVersion: '1.1', toVersion: '1.2' })).ok, true);

    const path = registry.findPath('session', '1.0', '1.2');
    assert.deepEqual(path.map((step) => step.migrationId), ['migration.session.1-0.to.1-1', 'migration.session.1-1.to.1-2']);

    const read = registry.get('migration.session.1-0.to.1-1');
    assert(read);
    (read as { title: string }).title = 'mutated';
    assert.equal(registry.get('migration.session.1-0.to.1-1')?.title, 'Session 1.1 migration');

    const duplicate = registry.register(customStep({ migrationId: 'migration.session.duplicate' }));
    assert.equal(duplicate.ok, false);
    assert.equal(duplicate.errors[0]?.code, 'MIGRATION_DUPLICATE_EDGE');
  });

  it('plans migration with dry-run and lock requirements without mutating data', () => {
    const policy = createCompatibilityPolicy({ lockExpiresInMs: 60_000 });
    const service = createCompatibilityMigrationService(policy);
    assert.equal(validateCompatibilityPolicy(policy).valid, true);

    const planned = service.planMigration(request());
    assert.equal(planned.ok, true);
    assert.equal(planned.value?.planId, deterministicMigrationPlanId('migration.request.001'));
    assert.equal(planned.value?.dryRunRequired, true);
    assert.equal(planned.value?.requiresLock, true);

    assert(planned.value);
    const earlyLock = service.acquireMigrationLock(planned.value.planId, T1, 'migration.runner');
    assert.equal(earlyLock.ok, false);
    assert.equal(earlyLock.errors[0]?.code, 'MIGRATION_DRY_RUN_REQUIRED');

    const dryRun = service.dryRunMigration(planned.value.planId, T1);
    assert.equal(dryRun.ok, true);
    assert.equal(dryRun.value?.dryRunId, deterministicMigrationDryRunId(planned.value.planId));
    assert.equal(dryRun.value?.changes[0]?.safeSummary.includes('Normalize legacy session state'), true);

    const lock = service.acquireMigrationLock(planned.value.planId, T2, 'migration.runner');
    assert.equal(lock.ok, true);
    assert.equal(lock.value?.lockId, deterministicMigrationLockId(planned.value.planId));
    assert.equal(lock.value?.status, 'active');

    assert(lock.value);
    const released = service.releaseMigrationLock(lock.value.lockId, T3);
    assert.equal(released.ok, true);
    assert.equal(released.value?.status, 'released');
  });

  it('blocks active execution migration unless explicitly acknowledged', () => {
    const service = createCompatibilityMigrationService();
    const blocked = service.planMigration(request({
      requestId: 'migration.request.active.blocked',
      domain: 'durable_execution',
      resourceId: 'execution.001',
      currentStatus: 'running',
      fromVersion: '0.9',
      toVersion: '1.0',
    }));
    assert.equal(blocked.ok, false);
    assert.equal(blocked.value?.status, 'blocked');
    assert.equal(blocked.errors[0]?.code, 'MIGRATION_ACTIVE_EXECUTION_REQUIRES_ACK');

    const acknowledged = service.planMigration(request({
      requestId: 'migration.request.active.ack',
      domain: 'durable_execution',
      resourceId: 'execution.001',
      currentStatus: 'running',
      acknowledgedActiveExecution: true,
      fromVersion: '0.9',
      toVersion: '1.0',
    }));
    assert.equal(acknowledged.ok, true);
    assert.equal(acknowledged.value?.requiresApproval, true);
    assert.equal(acknowledged.value?.metadata.activeExecution, true);
  });

  it('protects verified knowledge from destructive or non-preserving migrations', () => {
    const registry = createCompatibilityMigrationRegistry([]);
    const destructive = registry.register(customStep({
      migrationId: 'migration.knowledge.destructive',
      domain: 'knowledge',
      fromVersion: '1.0.0',
      toVersion: '2.0.0',
      title: 'Destructive knowledge migration',
      description: 'Would overwrite verified knowledge records.',
      riskLevel: 'critical',
      destructive: true,
      requiresApproval: true,
      preservesVerifiedKnowledge: false,
    }));
    assert.equal(destructive.ok, true);
    const service = createCompatibilityMigrationService(undefined, registry);

    const blocked = service.planMigration(request({
      requestId: 'migration.request.knowledge.blocked',
      domain: 'knowledge',
      resourceId: 'knowledge.package.001',
      fromVersion: '1.0.0',
      toVersion: '2.0.0',
      containsVerifiedKnowledge: true,
      destructive: true,
    }));
    assert.equal(blocked.ok, false);
    assert.equal(blocked.errors[0]?.code, 'MIGRATION_VERIFIED_KNOWLEDGE_PROTECTED');
  });

  it('supports no-op plans and preserves audit order', () => {
    const service = createCompatibilityMigrationService();
    const noop = service.planMigration(request({
      requestId: 'migration.request.noop',
      fromVersion: '1.0',
      toVersion: '1.0',
    }));
    assert.equal(noop.ok, true);
    assert.equal(noop.value?.status, 'noop');
    assert.equal(noop.value?.steps.length, 0);

    const events = service.listAuditEvents('migration.request.noop');
    assert.deepEqual(events.map((event) => event.eventType), ['compatibility.migration.plan.created']);
    (events[0] as { safeSummary: string }).safeSummary = 'mutated';
    assert.notEqual(service.listAuditEvents('migration.request.noop')[0]?.safeSummary, 'mutated');
  });
});
