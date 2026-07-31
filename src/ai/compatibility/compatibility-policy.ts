import {
  COMPATIBILITY_DOMAINS,
  COMPATIBILITY_SCHEMA_VERSION,
  createCompatibilityMetadata,
  type CompatibilityDomain,
  type CompatibilityPolicy,
  type MigrationRiskLevel,
  type MigrationStep,
} from './compatibility-models.js';

const migrationRiskOrder: Readonly<Record<MigrationRiskLevel, number>> = Object.freeze({
  low: 1,
  medium: 2,
  high: 3,
  critical: 4,
});

export const migrationRiskOrderOf = (risk: MigrationRiskLevel): number => migrationRiskOrder[risk];

export const migrationRiskAtLeast = (risk: MigrationRiskLevel, minimum: MigrationRiskLevel): boolean =>
  migrationRiskOrderOf(risk) >= migrationRiskOrderOf(minimum);

export const DEFAULT_ACTIVE_EXECUTION_STATUSES = Object.freeze([
  'queued',
  'running',
  'waiting',
  'waiting_for_approval',
  'retrying',
  'compensating',
] as const satisfies readonly string[]);

export const DEFAULT_COMPATIBILITY_POLICY: CompatibilityPolicy = Object.freeze({
  schemaVersion: COMPATIBILITY_SCHEMA_VERSION,
  policyId: 'compatibility.policy.default',
  allowedDomains: Object.freeze([...COMPATIBILITY_DOMAINS]),
  blockedDomains: Object.freeze([] as CompatibilityDomain[]),
  requireDryRun: true,
  requireLock: true,
  forbidSilentActiveExecutionMigration: true,
  protectVerifiedKnowledge: true,
  activeExecutionStatuses: DEFAULT_ACTIVE_EXECUTION_STATUSES,
  lockExpiresInMs: 5 * 60 * 1000,
  maxStepsPerPlan: 8,
  metadata: createCompatibilityMetadata({ builtIn: true }),
});

export type CompatibilityPolicyOverrides = Partial<Omit<CompatibilityPolicy, 'allowedDomains' | 'blockedDomains' | 'activeExecutionStatuses' | 'metadata'>> & {
  allowedDomains?: readonly CompatibilityDomain[];
  blockedDomains?: readonly CompatibilityDomain[];
  activeExecutionStatuses?: readonly string[];
  metadata?: CompatibilityPolicy['metadata'];
};

export const createCompatibilityPolicy = (
  overrides: CompatibilityPolicyOverrides = Object.freeze({}),
): CompatibilityPolicy => Object.freeze({
  ...DEFAULT_COMPATIBILITY_POLICY,
  ...overrides,
  allowedDomains: Object.freeze([...(overrides.allowedDomains ?? DEFAULT_COMPATIBILITY_POLICY.allowedDomains)]),
  blockedDomains: Object.freeze([...(overrides.blockedDomains ?? DEFAULT_COMPATIBILITY_POLICY.blockedDomains)]),
  activeExecutionStatuses: Object.freeze([...(overrides.activeExecutionStatuses ?? DEFAULT_COMPATIBILITY_POLICY.activeExecutionStatuses)]),
  metadata: createCompatibilityMetadata(overrides.metadata ?? DEFAULT_COMPATIBILITY_POLICY.metadata),
});

const step = (details: Omit<MigrationStep, 'schemaVersion' | 'metadata'> & { metadata?: MigrationStep['metadata'] }): MigrationStep => Object.freeze({
  schemaVersion: COMPATIBILITY_SCHEMA_VERSION,
  ...details,
  metadata: createCompatibilityMetadata(details.metadata),
});

export const DEFAULT_MIGRATION_STEPS = Object.freeze([
  step({ migrationId: 'migration.session.0-9.to.1-0', domain: 'session', fromVersion: '0.9', toVersion: '1.0', title: 'Session schema baseline migration', description: 'Normalize legacy session state into the 1.0 session contract.', riskLevel: 'medium', destructive: false, requiresApproval: false, requiresLock: true, preservesVerifiedKnowledge: true }),
  step({ migrationId: 'migration.memory.0-9.to.1-0', domain: 'memory', fromVersion: '0.9', toVersion: '1.0', title: 'Memory lifecycle baseline migration', description: 'Normalize legacy memory records into the 1.0 lifecycle contract.', riskLevel: 'medium', destructive: false, requiresApproval: false, requiresLock: true, preservesVerifiedKnowledge: true }),
  step({ migrationId: 'migration.knowledge.0-9-0.to.1-0-0', domain: 'knowledge', fromVersion: '0.9.0', toVersion: '1.0.0', title: 'Knowledge package baseline migration', description: 'Version legacy knowledge package metadata without overwriting verified records.', riskLevel: 'high', destructive: false, requiresApproval: true, requiresLock: true, preservesVerifiedKnowledge: true }),
  step({ migrationId: 'migration.capability.0-9.to.1-0', domain: 'capability', fromVersion: '0.9', toVersion: '1.0', title: 'Capability policy baseline migration', description: 'Normalize capability contracts and grants into the 1.0 permission model.', riskLevel: 'medium', destructive: false, requiresApproval: false, requiresLock: true, preservesVerifiedKnowledge: true }),
  step({ migrationId: 'migration.provider.0-9.to.1-0', domain: 'provider', fromVersion: '0.9', toVersion: '1.0', title: 'Provider configuration baseline migration', description: 'Normalize provider settings into the 1.0 provider configuration shape.', riskLevel: 'medium', destructive: false, requiresApproval: false, requiresLock: true, preservesVerifiedKnowledge: true }),
  step({ migrationId: 'migration.extension.0-9.to.1-0', domain: 'extension', fromVersion: '0.9', toVersion: '1.0', title: 'Extension manifest baseline migration', description: 'Normalize extension manifests into the 1.0 extension SDK contract.', riskLevel: 'medium', destructive: false, requiresApproval: false, requiresLock: true, preservesVerifiedKnowledge: true }),
  step({ migrationId: 'migration.config.0-9.to.1-0', domain: 'config', fromVersion: '0.9', toVersion: '1.0', title: 'Workspace configuration baseline migration', description: 'Normalize non-secret workspace configuration into the current config contract.', riskLevel: 'medium', destructive: false, requiresApproval: false, requiresLock: true, preservesVerifiedKnowledge: true }),
  step({ migrationId: 'migration.workspace.0-9.to.1-0', domain: 'workspace', fromVersion: '0.9', toVersion: '1.0', title: 'Secure workspace policy baseline migration', description: 'Normalize workspace policy metadata into secure agent workspace 1.0.', riskLevel: 'medium', destructive: false, requiresApproval: false, requiresLock: true, preservesVerifiedKnowledge: true }),
  step({ migrationId: 'migration.durable-execution.0-9.to.1-0', domain: 'durable_execution', fromVersion: '0.9', toVersion: '1.0', title: 'Durable execution baseline migration', description: 'Normalize durable workflow state into the 1.0 replay contract.', riskLevel: 'critical', destructive: false, requiresApproval: true, requiresLock: true, preservesVerifiedKnowledge: true }),
] as const satisfies readonly MigrationStep[]);
