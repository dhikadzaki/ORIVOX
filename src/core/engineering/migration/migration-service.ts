import { ENGINEERING_SCHEMA_VERSION, createEngineeringMetadata } from '../models.js';
import { type MigrationPlan, type SchemaChange, createMigrationId } from './migration-models.js';
import type { EngineeringResult } from '../errors.js';
import { createEngineeringResult } from '../errors.js';

export type MigrationService = Readonly<{
  planMigration(changes: readonly SchemaChange[]): EngineeringResult<MigrationPlan>;
  detectDestructiveChanges(changes: readonly SchemaChange[]): EngineeringResult<readonly string[]>;
  checkBackwardCompatibility(changes: readonly SchemaChange[]): EngineeringResult<readonly string[]>;
}>;

export const createMigrationService = (): MigrationService => {
  const planMigration = (changes: readonly SchemaChange[]): EngineeringResult<MigrationPlan> => {
    const destructive = changes.filter(c => c.destructive);
    const requiresApproval = destructive.length > 0;

    const plan: MigrationPlan = Object.freeze({
      schemaVersion: ENGINEERING_SCHEMA_VERSION,
      migrationId: createMigrationId(),
      changes: Object.freeze(changes.map(c => Object.freeze({ ...c }))),
      ordering: Object.freeze(changes.map(c => c.changeId)),
      dryRunAvailable: true,
      transactionStrategy: requiresApproval ? 'per_change' : 'single',
      rollbackAvailable: destructive.length === 0,
      requiresApproval,
      createdAt: new Date().toISOString(),
      metadata: createEngineeringMetadata(),
    });

    return createEngineeringResult(plan);
  };

  const detectDestructiveChanges = (changes: readonly SchemaChange[]): EngineeringResult<readonly string[]> => {
    return createEngineeringResult(Object.freeze(
      changes.filter(c => c.destructive).map(c => `${c.type}: ${c.target}`)
    ));
  };

  const checkBackwardCompatibility = (changes: readonly SchemaChange[]): EngineeringResult<readonly string[]> => {
    return createEngineeringResult(Object.freeze(
      changes.filter(c => !c.backwardCompatible).map(c => `${c.type}: ${c.target} is not backward compatible`)
    ));
  };

  return Object.freeze({ planMigration, detectDestructiveChanges, checkBackwardCompatibility });
};
