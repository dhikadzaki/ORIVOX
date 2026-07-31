import { ENGINEERING_SCHEMA_VERSION, type EngineeringMetadata } from '../models.js';

export type RollbackPlan = Readonly<{
  schemaVersion: typeof ENGINEERING_SCHEMA_VERSION;
  rollbackId: string;
  deploymentId: string;
  strategy: string;
  steps: readonly string[];
  verificationSteps: readonly string[];
  irreversible: boolean;
  compensationSteps: readonly string[];
  autoRemediate: boolean;
  createdAt: string;
  metadata: EngineeringMetadata;
}>;

export const createRollbackId = (id?: string): string =>
  id ?? `eng-rb-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
