import {
  OPERATIONS_COMPONENT_KINDS,
  PRODUCTION_OPERATIONS_SCHEMA_VERSION,
  createProductionOperationsMetadata,
  type OperationsComponentKind,
  type ProductionOperationsMetadata,
} from './production-operations-models.js';

export type ProductionOperationsPolicy = Readonly<{
  schemaVersion: typeof PRODUCTION_OPERATIONS_SCHEMA_VERSION;
  policyId: string;
  allowedComponentKinds: readonly OperationsComponentKind[];
  requireCheckpointBeforeShutdown: true;
  requireStartupRecoveryPlan: true;
  requireRunbookForCriticalAlerts: true;
  requireRestoreDryRun: true;
  maxActiveDegradedModes: number;
  maxSourceRefs: number;
  maxRunbookSteps: number;
  maxRecoveryActions: number;
  metadata: ProductionOperationsMetadata;
}>;

export const DEFAULT_PRODUCTION_OPERATIONS_POLICY: ProductionOperationsPolicy = Object.freeze({
  schemaVersion: PRODUCTION_OPERATIONS_SCHEMA_VERSION,
  policyId: 'production.operations.policy.default',
  allowedComponentKinds: OPERATIONS_COMPONENT_KINDS,
  requireCheckpointBeforeShutdown: true,
  requireStartupRecoveryPlan: true,
  requireRunbookForCriticalAlerts: true,
  requireRestoreDryRun: true,
  maxActiveDegradedModes: 8,
  maxSourceRefs: 16,
  maxRunbookSteps: 16,
  maxRecoveryActions: 32,
  metadata: createProductionOperationsMetadata({ builtIn: true }),
});

export type ProductionOperationsPolicyOverrides = Partial<Omit<ProductionOperationsPolicy,
  | 'allowedComponentKinds'
  | 'requireCheckpointBeforeShutdown'
  | 'requireStartupRecoveryPlan'
  | 'requireRunbookForCriticalAlerts'
  | 'requireRestoreDryRun'
  | 'metadata'
>> & {
  allowedComponentKinds?: readonly OperationsComponentKind[];
  requireCheckpointBeforeShutdown?: true;
  requireStartupRecoveryPlan?: true;
  requireRunbookForCriticalAlerts?: true;
  requireRestoreDryRun?: true;
  metadata?: ProductionOperationsMetadata;
};

export const createProductionOperationsPolicy = (
  overrides: ProductionOperationsPolicyOverrides = Object.freeze({}),
): ProductionOperationsPolicy => Object.freeze({
  ...DEFAULT_PRODUCTION_OPERATIONS_POLICY,
  ...overrides,
  allowedComponentKinds: Object.freeze([...(overrides.allowedComponentKinds ?? DEFAULT_PRODUCTION_OPERATIONS_POLICY.allowedComponentKinds)]),
  requireCheckpointBeforeShutdown: true,
  requireStartupRecoveryPlan: true,
  requireRunbookForCriticalAlerts: true,
  requireRestoreDryRun: true,
  metadata: createProductionOperationsMetadata(overrides.metadata ?? DEFAULT_PRODUCTION_OPERATIONS_POLICY.metadata),
});
