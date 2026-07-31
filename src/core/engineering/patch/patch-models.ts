import { ENGINEERING_SCHEMA_VERSION, type EngineeringMetadata } from '../models.js';

export type PatchOperation = 'add' | 'modify' | 'delete' | 'move';

export type PatchTarget = Readonly<{
  filePath: string;
  operation: PatchOperation;
  oldContent?: string;
  newContent?: string;
  sourcePath?: string;
  targetPath?: string;
}>;

export type PatchSequence = Readonly<{
  schemaVersion: typeof ENGINEERING_SCHEMA_VERSION;
  patchId: string;
  targets: readonly PatchTarget[];
  checksum: string;
  snapshotChecksum: string;
  precondition: string;
  createdAt: string;
  metadata: EngineeringMetadata;
}>;

export type PatchValidationResult = Readonly<{
  valid: boolean;
  conflicts: readonly string[];
  staleTargets: readonly string[];
  pathViolations: readonly string[];
  ownershipViolations: readonly string[];
  warnings: readonly string[];
}>;

export type PatchApplicationResult = Readonly<{
  applied: boolean;
  patchId: string;
  appliedTargets: readonly string[];
  failedTargets: readonly string[];
  partialFailure: boolean;
  rollbackAvailable: boolean;
  timestamp: string;
}>;

export const createPatchId = (id?: string): string =>
  id ?? `eng-patch-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
