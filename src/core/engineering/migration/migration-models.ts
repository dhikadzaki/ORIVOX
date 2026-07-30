import { ENGINEERING_SCHEMA_VERSION, type EngineeringMetadata } from '../models.js';

export type SchemaChangeType = 'add_table' | 'drop_table' | 'add_column' | 'drop_column' | 'modify_column' | 'add_index' | 'drop_index' | 'add_constraint' | 'drop_constraint' | 'data_migration';

export type SchemaChange = Readonly<{
  changeId: string;
  type: SchemaChangeType;
  target: string;
  description: string;
  backwardCompatible: boolean;
  destructive: boolean;
  requiresApproval: boolean;
  rollbackStrategy: string;
}>;

export type MigrationPlan = Readonly<{
  schemaVersion: typeof ENGINEERING_SCHEMA_VERSION;
  migrationId: string;
  changes: readonly SchemaChange[];
  ordering: readonly string[];
  dryRunAvailable: boolean;
  transactionStrategy: 'single' | 'per_change' | 'none';
  rollbackAvailable: boolean;
  requiresApproval: boolean;
  createdAt: string;
  metadata: EngineeringMetadata;
}>;

export const createMigrationId = (id?: string): string =>
  id ?? `eng-mig-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
