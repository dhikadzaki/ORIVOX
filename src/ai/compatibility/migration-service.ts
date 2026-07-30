import {
  COMPATIBILITY_SCHEMA_VERSION,
  createCompatibilityError,
  createCompatibilityMetadata,
  deterministicCompatibilityAuditEventId,
  deterministicMigrationDryRunId,
  deterministicMigrationLockId,
  deterministicMigrationPlanId,
  type CompatibilityAuditEvent,
  type CompatibilityAuditEventType,
  type CompatibilityError,
  type CompatibilityPolicy,
  type CompatibilityResult,
  type MigrationDecision,
  type MigrationDryRunReport,
  type MigrationLock,
  type MigrationPlan,
  type MigrationRequest,
  type MigrationStep,
} from './compatibility-models.js';
import { DEFAULT_COMPATIBILITY_POLICY, createCompatibilityPolicy, migrationRiskAtLeast } from './compatibility-policy.js';
import { createCompatibilityMigrationRegistry, type CompatibilityMigrationRegistry } from './migration-registry.js';
import {
  isStrictCompatibilityTimestamp,
  validateCompatibilityPolicy,
  validateMigrationDryRunReport,
  validateMigrationLock,
  validateMigrationPlan,
  validateMigrationRequest,
} from './compatibility-validation.js';

export type CompatibilityMigrationService = Readonly<{
  planMigration(request: MigrationRequest): CompatibilityResult<MigrationPlan>;
  dryRunMigration(planId: string, timestamp: string): CompatibilityResult<MigrationDryRunReport>;
  acquireMigrationLock(planId: string, timestamp: string, ownerId: string): CompatibilityResult<MigrationLock>;
  releaseMigrationLock(lockId: string, timestamp: string): CompatibilityResult<MigrationLock>;
  getPlan(planId: string): MigrationPlan | undefined;
  getDryRun(dryRunId: string): MigrationDryRunReport | undefined;
  getLock(lockId: string): MigrationLock | undefined;
  listAuditEvents(requestId?: string): readonly CompatibilityAuditEvent[];
  clear(timestamp: string): CompatibilityResult;
}>;

const safeTimestamp = (timestamp: string): string =>
  isStrictCompatibilityTimestamp(timestamp) ? timestamp : '1970-01-01T00:00:00.000Z';

const clonePlan = (plan: MigrationPlan): MigrationPlan => structuredClone(plan) as MigrationPlan;
const cloneDryRun = (report: MigrationDryRunReport): MigrationDryRunReport => structuredClone(report) as MigrationDryRunReport;
const cloneLock = (lock: MigrationLock): MigrationLock => structuredClone(lock) as MigrationLock;
const cloneStep = (step: MigrationStep): MigrationStep => structuredClone(step) as MigrationStep;

const result = <TValue>(details: Partial<CompatibilityResult<TValue>> = Object.freeze({})): CompatibilityResult<TValue> => Object.freeze({
  ok: details.ok ?? (details.errors === undefined || details.errors.length === 0),
  ...(details.value === undefined ? {} : { value: details.value }),
  values: Object.freeze([...(details.values ?? [])]),
  warnings: Object.freeze([...(details.warnings ?? [])]),
  errors: Object.freeze([...(details.errors ?? [])]),
  auditEvents: Object.freeze([...(details.auditEvents ?? [])]),
  metadata: createCompatibilityMetadata(details.metadata),
});

export const createCompatibilityMigrationService = (
  policy: CompatibilityPolicy = DEFAULT_COMPATIBILITY_POLICY,
  registry: CompatibilityMigrationRegistry = createCompatibilityMigrationRegistry(),
): CompatibilityMigrationService => {
  const resolvedPolicy = createCompatibilityPolicy(policy);
  let plans = Object.freeze([] as MigrationPlan[]);
  let dryRuns = Object.freeze([] as MigrationDryRunReport[]);
  let locks = Object.freeze([] as MigrationLock[]);
  let auditEvents = Object.freeze([] as CompatibilityAuditEvent[]);

  const appendEvent = (event: CompatibilityAuditEvent): void => {
    auditEvents = Object.freeze([...auditEvents, event].sort((left, right) => left.requestId.localeCompare(right.requestId) || left.sequence - right.sequence));
  };

  const eventFor = (
    requestId: string,
    eventType: CompatibilityAuditEventType,
    decision: MigrationDecision,
    timestamp: string,
    safeSummary: string,
  ): CompatibilityAuditEvent => {
    const sequence = auditEvents.filter((event) => event.requestId === requestId).length + 1;
    return Object.freeze({
      eventId: deterministicCompatibilityAuditEventId(requestId, sequence),
      requestId,
      sequence,
      eventType,
      decision,
      timestamp: safeTimestamp(timestamp),
      safeSummary,
      metadata: createCompatibilityMetadata(),
    });
  };

  const readPlan = (planId: string): MigrationPlan | undefined => plans.find((plan) => plan.planId === planId);
  const readDryRun = (dryRunId: string): MigrationDryRunReport | undefined => dryRuns.find((report) => report.dryRunId === dryRunId);
  const readLock = (lockId: string): MigrationLock | undefined => locks.find((lock) => lock.lockId === lockId);
  const hasPassedDryRun = (planId: string): boolean => dryRuns.some((report) => report.planId === planId && report.status === 'passed');
  const activeLockFor = (domain: string, resourceId: string, timestamp: string): MigrationLock | undefined => locks.find((lock) =>
    lock.domain === domain &&
    lock.resourceId === resourceId &&
    lock.status === 'active' &&
    Date.parse(lock.expiresAt) > Date.parse(safeTimestamp(timestamp)),
  );

  const storePlan = (plan: MigrationPlan): void => {
    plans = Object.freeze([...plans.filter((item) => item.planId !== plan.planId), clonePlan(plan)].sort((left, right) => left.planId.localeCompare(right.planId)));
  };

  const storeDryRun = (report: MigrationDryRunReport): void => {
    dryRuns = Object.freeze([...dryRuns.filter((item) => item.dryRunId !== report.dryRunId), cloneDryRun(report)].sort((left, right) => left.dryRunId.localeCompare(right.dryRunId)));
  };

  const storeLock = (lock: MigrationLock): void => {
    locks = Object.freeze([...locks.filter((item) => item.lockId !== lock.lockId), cloneLock(lock)].sort((left, right) => left.lockId.localeCompare(right.lockId)));
  };

  const createBlockedPlan = (request: MigrationRequest, errors: readonly CompatibilityError[], reason: string): MigrationPlan => Object.freeze({
    schemaVersion: COMPATIBILITY_SCHEMA_VERSION,
    planId: deterministicMigrationPlanId(request.requestId),
    requestId: request.requestId,
    domain: request.domain,
    resourceId: request.resourceId,
    fromVersion: request.fromVersion,
    toVersion: request.toVersion,
    status: 'blocked',
    decision: 'deny',
    reason,
    requiresApproval: false,
    requiresLock: false,
    dryRunRequired: false,
    steps: Object.freeze([]),
    createdAt: safeTimestamp(request.timestamp),
    warnings: Object.freeze([]),
    errors: Object.freeze([...errors]),
    metadata: createCompatibilityMetadata(request.metadata),
  });

  const service: CompatibilityMigrationService = Object.freeze({
    planMigration: (request): CompatibilityResult<MigrationPlan> => {
      const policyValidation = validateCompatibilityPolicy(resolvedPolicy);
      const requestValidation = validateMigrationRequest(request);
      const errors: CompatibilityError[] = [...policyValidation.errors, ...requestValidation.errors];
      let reason = 'Migration plan created.';
      let steps: readonly MigrationStep[] = Object.freeze([]);
      const activeStatus = request.currentStatus !== undefined && resolvedPolicy.activeExecutionStatuses.includes(request.currentStatus);
      const activeExecution = request.activeExecution === true || (request.domain === 'durable_execution' && activeStatus);

      if (!resolvedPolicy.allowedDomains.includes(request.domain) || resolvedPolicy.blockedDomains.includes(request.domain)) {
        errors.push(createCompatibilityError('MIGRATION_DOMAIN_DENIED', 'Migration domain is not allowed by policy.'));
        reason = 'Migration domain is denied by policy.';
      }
      if (activeExecution && resolvedPolicy.forbidSilentActiveExecutionMigration && request.acknowledgedActiveExecution !== true) {
        errors.push(createCompatibilityError('MIGRATION_ACTIVE_EXECUTION_REQUIRES_ACK', 'Active execution migration requires explicit acknowledgement.'));
        reason = 'Active execution migration cannot happen silently.';
      }
      if (request.fromVersion !== request.toVersion && errors.length === 0) {
        steps = registry.findPath(request.domain, request.fromVersion, request.toVersion, resolvedPolicy.maxStepsPerPlan);
        if (steps.length === 0) {
          errors.push(createCompatibilityError('MIGRATION_PATH_NOT_FOUND', 'No migration path exists for the requested version change.'));
          reason = 'No migration path exists.';
        }
      }
      if (steps.length > resolvedPolicy.maxStepsPerPlan) {
        errors.push(createCompatibilityError('MIGRATION_PLAN_TOO_LONG', 'Migration plan exceeds maxStepsPerPlan.'));
        reason = 'Migration plan exceeds maxStepsPerPlan.';
      }
      if (resolvedPolicy.protectVerifiedKnowledge && request.domain === 'knowledge' && request.containsVerifiedKnowledge === true && (request.destructive === true || steps.some((step) => step.destructive || !step.preservesVerifiedKnowledge))) {
        errors.push(createCompatibilityError('MIGRATION_VERIFIED_KNOWLEDGE_PROTECTED', 'Verified knowledge cannot be overwritten without version-preserving migration.'));
        reason = 'Verified knowledge is protected from destructive migration.';
      }

      if (errors.length > 0) {
        const blocked = createBlockedPlan(request, errors, reason);
        storePlan(blocked);
        const event = eventFor(request.requestId, 'compatibility.migration.plan.blocked', 'deny', request.timestamp, reason);
        appendEvent(event);
        return result({ ok: false, value: clonePlan(blocked), values: Object.freeze([clonePlan(blocked)]), errors, auditEvents: Object.freeze([event]) });
      }

      const noop = request.fromVersion === request.toVersion;
      const requiresApproval = request.destructive === true || steps.some((step) => step.requiresApproval || migrationRiskAtLeast(step.riskLevel, 'high'));
      const requiresLock = !noop && resolvedPolicy.requireLock && steps.some((step) => step.requiresLock);
      const dryRunRequired = !noop && resolvedPolicy.requireDryRun;
      const plan: MigrationPlan = Object.freeze({
        schemaVersion: COMPATIBILITY_SCHEMA_VERSION,
        planId: deterministicMigrationPlanId(request.requestId),
        requestId: request.requestId,
        domain: request.domain,
        resourceId: request.resourceId,
        fromVersion: request.fromVersion,
        toVersion: request.toVersion,
        status: noop ? 'noop' : 'planned',
        decision: noop ? 'noop' : 'allow',
        reason: noop ? 'Resource is already at the requested version.' : reason,
        requiresApproval,
        requiresLock,
        dryRunRequired,
        steps: Object.freeze(steps.map(cloneStep)),
        createdAt: request.timestamp,
        warnings: Object.freeze([]),
        errors: Object.freeze([]),
        metadata: createCompatibilityMetadata({ ...request.metadata, activeExecution }),
      });
      const validation = validateMigrationPlan(plan);
      if (!validation.valid) return result({ ok: false, errors: validation.errors });
      storePlan(plan);
      const event = eventFor(request.requestId, 'compatibility.migration.plan.created', plan.decision, request.timestamp, plan.reason);
      appendEvent(event);
      return result({ value: clonePlan(plan), values: Object.freeze([clonePlan(plan)]), auditEvents: Object.freeze([event]) });
    },
    dryRunMigration: (planId, timestamp): CompatibilityResult<MigrationDryRunReport> => {
      const plan = readPlan(planId);
      const errors: CompatibilityError[] = [];
      if (plan === undefined) errors.push(createCompatibilityError('MIGRATION_PLAN_NOT_FOUND', 'Migration plan was not found.'));
      if (!isStrictCompatibilityTimestamp(timestamp)) errors.push(createCompatibilityError('MIGRATION_TIMESTAMP_INVALID', 'timestamp must be canonical ISO.'));
      if (plan !== undefined && plan.status === 'blocked') errors.push(createCompatibilityError('MIGRATION_PLAN_BLOCKED', 'Blocked migration plans cannot be dry-run.'));
      if (plan === undefined || errors.length > 0) {
        const event = eventFor(planId, 'compatibility.migration.dry_run.completed', 'deny', timestamp, 'Migration dry-run failed.');
        appendEvent(event);
        return result({ ok: false, errors, auditEvents: Object.freeze([event]) });
      }
      const changes = Object.freeze(plan.steps.map((step) => Object.freeze({
        domain: step.domain,
        resourceId: plan.resourceId,
        fromVersion: step.fromVersion,
        toVersion: step.toVersion,
        migrationId: step.migrationId,
        destructive: step.destructive,
        safeSummary: step.description,
        metadata: createCompatibilityMetadata(step.metadata),
      })));
      const report: MigrationDryRunReport = Object.freeze({
        schemaVersion: COMPATIBILITY_SCHEMA_VERSION,
        dryRunId: deterministicMigrationDryRunId(plan.planId),
        planId: plan.planId,
        status: 'passed',
        checkedAt: timestamp,
        changes,
        warnings: Object.freeze([]),
        errors: Object.freeze([]),
        metadata: createCompatibilityMetadata({ dryRunOnly: true }),
      });
      const validation = validateMigrationDryRunReport(report);
      if (!validation.valid) return result({ ok: false, errors: validation.errors });
      storeDryRun(report);
      const event = eventFor(plan.planId, 'compatibility.migration.dry_run.completed', 'allow', timestamp, 'Migration dry-run completed without applying changes.');
      appendEvent(event);
      return result({ value: cloneDryRun(report), values: Object.freeze([cloneDryRun(report)]), auditEvents: Object.freeze([event]) });
    },
    acquireMigrationLock: (planId, timestamp, ownerId): CompatibilityResult<MigrationLock> => {
      const plan = readPlan(planId);
      const errors: CompatibilityError[] = [];
      if (plan === undefined) errors.push(createCompatibilityError('MIGRATION_PLAN_NOT_FOUND', 'Migration plan was not found.'));
      if (ownerId.trim().length === 0) errors.push(createCompatibilityError('MIGRATION_LOCK_OWNER_REQUIRED', 'ownerId is required.'));
      if (!isStrictCompatibilityTimestamp(timestamp)) errors.push(createCompatibilityError('MIGRATION_TIMESTAMP_INVALID', 'timestamp must be canonical ISO.'));
      if (plan !== undefined && plan.status !== 'planned') errors.push(createCompatibilityError('MIGRATION_LOCK_PLAN_INVALID', 'Only planned migrations can acquire locks.'));
      if (plan !== undefined && plan.dryRunRequired && !hasPassedDryRun(plan.planId)) errors.push(createCompatibilityError('MIGRATION_DRY_RUN_REQUIRED', 'Dry-run must pass before acquiring a migration lock.'));
      if (plan !== undefined && activeLockFor(plan.domain, plan.resourceId, timestamp) !== undefined) errors.push(createCompatibilityError('MIGRATION_LOCK_CONFLICT', 'An active migration lock already exists for this resource.'));
      if (plan === undefined || errors.length > 0) {
        const event = eventFor(planId, 'compatibility.migration.lock.acquired', 'deny', timestamp, 'Migration lock acquisition blocked.');
        appendEvent(event);
        return result({ ok: false, errors, auditEvents: Object.freeze([event]) });
      }
      const acquiredAtMs = Date.parse(timestamp);
      const lock: MigrationLock = Object.freeze({
        schemaVersion: COMPATIBILITY_SCHEMA_VERSION,
        lockId: deterministicMigrationLockId(plan.planId),
        planId: plan.planId,
        domain: plan.domain,
        resourceId: plan.resourceId,
        status: 'active',
        acquiredBy: ownerId,
        acquiredAt: timestamp,
        expiresAt: new Date(acquiredAtMs + resolvedPolicy.lockExpiresInMs).toISOString(),
        metadata: createCompatibilityMetadata({ policyId: resolvedPolicy.policyId }),
      });
      const validation = validateMigrationLock(lock);
      if (!validation.valid) return result({ ok: false, errors: validation.errors });
      storeLock(lock);
      const event = eventFor(plan.planId, 'compatibility.migration.lock.acquired', 'allow', timestamp, 'Migration lock acquired.');
      appendEvent(event);
      return result({ value: cloneLock(lock), values: Object.freeze([cloneLock(lock)]), auditEvents: Object.freeze([event]) });
    },
    releaseMigrationLock: (lockId, timestamp): CompatibilityResult<MigrationLock> => {
      const lock = readLock(lockId);
      const errors: CompatibilityError[] = [];
      if (lock === undefined) errors.push(createCompatibilityError('MIGRATION_LOCK_NOT_FOUND', 'Migration lock was not found.'));
      if (!isStrictCompatibilityTimestamp(timestamp)) errors.push(createCompatibilityError('MIGRATION_TIMESTAMP_INVALID', 'timestamp must be canonical ISO.'));
      if (lock !== undefined && lock.status !== 'active') errors.push(createCompatibilityError('MIGRATION_LOCK_INVALID_STATE', 'Only active locks can be released.'));
      if (lock === undefined || errors.length > 0) {
        const event = eventFor(lockId, 'compatibility.migration.lock.released', 'deny', timestamp, 'Migration lock release blocked.');
        appendEvent(event);
        return result({ ok: false, errors, auditEvents: Object.freeze([event]) });
      }
      const released = Object.freeze({ ...lock, status: 'released' as const, releasedAt: timestamp });
      const validation = validateMigrationLock(released);
      if (!validation.valid) return result({ ok: false, errors: validation.errors });
      storeLock(released);
      const event = eventFor(lock.planId, 'compatibility.migration.lock.released', 'allow', timestamp, 'Migration lock released.');
      appendEvent(event);
      return result({ value: cloneLock(released), values: Object.freeze([cloneLock(released)]), auditEvents: Object.freeze([event]) });
    },
    getPlan: (planId): MigrationPlan | undefined => {
      const plan = readPlan(planId);
      return plan === undefined ? undefined : clonePlan(plan);
    },
    getDryRun: (dryRunId): MigrationDryRunReport | undefined => {
      const report = readDryRun(dryRunId);
      return report === undefined ? undefined : cloneDryRun(report);
    },
    getLock: (lockId): MigrationLock | undefined => {
      const lock = readLock(lockId);
      return lock === undefined ? undefined : cloneLock(lock);
    },
    listAuditEvents: (requestId): readonly CompatibilityAuditEvent[] => {
      const filtered = requestId === undefined ? auditEvents : auditEvents.filter((event) => event.requestId === requestId);
      return Object.freeze(filtered.map((event) => structuredClone(event) as CompatibilityAuditEvent));
    },
    clear: (timestamp): CompatibilityResult => {
      plans = Object.freeze([] as MigrationPlan[]);
      dryRuns = Object.freeze([] as MigrationDryRunReport[]);
      locks = Object.freeze([] as MigrationLock[]);
      const event = eventFor('compatibility.clear', 'compatibility.migration.cleared', 'allow', timestamp, 'Compatibility migration control-plane state cleared.');
      appendEvent(event);
      return result({ auditEvents: Object.freeze([event]) });
    },
  });

  return service;
};
