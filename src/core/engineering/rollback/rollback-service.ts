import { ENGINEERING_SCHEMA_VERSION, createEngineeringMetadata } from '../models.js';
import { type RollbackPlan, createRollbackId } from './rollback-models.js';
import type { EngineeringResult } from '../errors.js';
import { createEngineeringResult } from '../errors.js';

export type RollbackService = Readonly<{
  planRollback(deploymentId: string, strategy: string, irreversible: boolean): EngineeringResult<RollbackPlan>;
  validatePlan(plan: RollbackPlan): EngineeringResult<{ valid: boolean; warnings: readonly string[] }>;
}>;

export const createRollbackService = (): RollbackService => {
  const planRollback = (deploymentId: string, strategy: string, irreversible: boolean): EngineeringResult<RollbackPlan> => {
    const plan: RollbackPlan = Object.freeze({
      schemaVersion: ENGINEERING_SCHEMA_VERSION,
      rollbackId: createRollbackId(),
      deploymentId,
      strategy,
      steps: Object.freeze(['halt-traffic', 'restore-artifact', 'verify-health', 'resume-traffic']),
      verificationSteps: Object.freeze(['smoke-test', 'health-check']),
      irreversible,
      compensationSteps: irreversible ? Object.freeze(['data-recovery-procedure', 'manual-intervention-required']) : Object.freeze([]),
      autoRemediate: !irreversible,
      createdAt: new Date().toISOString(),
      metadata: createEngineeringMetadata(),
    });
    return createEngineeringResult(plan);
  };

  const validatePlan = (plan: RollbackPlan): EngineeringResult<{ valid: boolean; warnings: readonly string[] }> => {
    const warnings: string[] = [];
    if (plan.irreversible) warnings.push('Rollback is irreversible, compensation required');
    return createEngineeringResult(Object.freeze({ valid: true, warnings: Object.freeze(warnings) }));
  };

  return Object.freeze({ planRollback, validatePlan });
};
