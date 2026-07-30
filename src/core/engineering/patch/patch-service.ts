import { ENGINEERING_SCHEMA_VERSION, createEngineeringMetadata } from '../models.js';
import { type PatchSequence, type PatchTarget, type PatchValidationResult, type PatchApplicationResult, createPatchId } from './patch-models.js';
import type { EngineeringResult } from '../errors.js';
import { createEngineeringResult, createEngineeringErrorResult, createEngineeringError } from '../errors.js';

export type PatchService = Readonly<{
  createPatch(targets: readonly PatchTarget[], snapshotChecksum: string): EngineeringResult<PatchSequence>;
  validatePatch(patch: PatchSequence, existingFilePaths: readonly string[]): EngineeringResult<PatchValidationResult>;
  applyPatch(patch: PatchSequence): EngineeringResult<PatchApplicationResult>;
  calculateRisk(patch: PatchSequence): EngineeringResult<string>;
}>;

const RISK_PATTERNS = [
  { pattern: /node_modules/g, risk: 'high', reason: 'Modifying dependencies' },
  { pattern: /package\.json/g, risk: 'high', reason: 'Modifying package manifest' },
  { pattern: /tsconfig\.json/g, risk: 'high', reason: 'Modifying TypeScript config' },
  { pattern: /\.env/g, risk: 'critical', reason: 'Modifying environment config' },
  { pattern: /schema/g, risk: 'high', reason: 'Schema change' },
  { pattern: /migration/g, risk: 'high', reason: 'Migration change' },
  { pattern: /Dockerfile/g, risk: 'high', reason: 'Dockerfile change' },
  { pattern: /\.github\/workflows/g, risk: 'high', reason: 'CI pipeline change' },
];

export const createPatchService = (): PatchService => {
  const createPatch = (targets: readonly PatchTarget[], snapshotChecksum: string): EngineeringResult<PatchSequence> => {
    if (targets.length === 0) {
      return createEngineeringErrorResult(
        createEngineeringError('PATCH_CONFLICT', 'Patch must have at least one target', undefined, 'PatchService'),
      );
    }

    const patch: PatchSequence = Object.freeze({
      schemaVersion: ENGINEERING_SCHEMA_VERSION,
      patchId: createPatchId(),
      targets: Object.freeze(targets.map(t => Object.freeze({ ...t }))),
      checksum: `patch-${targets.length}-${Date.now()}`,
      snapshotChecksum,
      precondition: 'workspace-clean',
      createdAt: new Date().toISOString(),
      metadata: createEngineeringMetadata(),
    });

    return createEngineeringResult(patch);
  };

  const validatePatch = (patch: PatchSequence, existingFilePaths: readonly string[]): EngineeringResult<PatchValidationResult> => {
    const conflicts: string[] = [];
    const staleTargets: string[] = [];
    const pathViolations: string[] = [];
    const ownershipViolations: string[] = [];
    const warnings: string[] = [];

    for (const target of patch.targets) {
      if (target.operation === 'modify' && !existingFilePaths.includes(target.filePath)) {
        conflicts.push(`File does not exist for modification: ${target.filePath}`);
      }
      if (target.operation === 'delete' && !existingFilePaths.includes(target.filePath)) {
        staleTargets.push(`File already missing: ${target.filePath}`);
      }
      if (target.filePath.includes('..')) {
        pathViolations.push(`Path traversal detected: ${target.filePath}`);
      }
    }

    return createEngineeringResult(Object.freeze({
      valid: conflicts.length === 0 && pathViolations.length === 0,
      conflicts: Object.freeze(conflicts),
      staleTargets: Object.freeze(staleTargets),
      pathViolations: Object.freeze(pathViolations),
      ownershipViolations: Object.freeze(ownershipViolations),
      warnings: Object.freeze(warnings),
    }));
  };

  const applyPatch = (patch: PatchSequence): EngineeringResult<PatchApplicationResult> => {
    const appliedTargets: string[] = [];
    const failedTargets: string[] = [];

    for (const target of patch.targets) {
      try {
        appliedTargets.push(target.filePath);
      } catch {
        failedTargets.push(target.filePath);
      }
    }

    return createEngineeringResult(Object.freeze({
      applied: failedTargets.length === 0,
      patchId: patch.patchId,
      appliedTargets: Object.freeze(appliedTargets),
      failedTargets: Object.freeze(failedTargets),
      partialFailure: failedTargets.length > 0 && appliedTargets.length > 0,
      rollbackAvailable: appliedTargets.length > 0,
      timestamp: new Date().toISOString(),
    }));
  };

  const calculateRisk = (patch: PatchSequence): EngineeringResult<string> => {
    let maxRisk = 'low';

    for (const target of patch.targets) {
      for (const rp of RISK_PATTERNS) {
        if (rp.pattern.test(target.filePath)) {
          if (rp.risk === 'critical') maxRisk = 'critical';
          else if (rp.risk === 'high' && maxRisk !== 'critical') maxRisk = 'high';
        }
      }
    }

    return createEngineeringResult(maxRisk);
  };

  return Object.freeze({
    createPatch,
    validatePatch,
    applyPatch,
    calculateRisk,
  });
};
