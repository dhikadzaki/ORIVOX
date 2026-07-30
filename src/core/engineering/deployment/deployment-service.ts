import { ENGINEERING_SCHEMA_VERSION, createEngineeringMetadata } from '../models.js';
import { type DeploymentPlan, type EnvironmentType, type DeploymentStrategy, createDeploymentId } from './deployment-models.js';
import type { EngineeringResult } from '../errors.js';
import { createEngineeringResult, createEngineeringErrorResult, createEngineeringError } from '../errors.js';

export type DeploymentService = Readonly<{
  planDeployment(target: EnvironmentType, strategy: DeploymentStrategy, releaseId: string): EngineeringResult<DeploymentPlan>;
  checkProductionGuard(plan: DeploymentPlan): EngineeringResult<boolean>;
}>;

export const createDeploymentService = (): DeploymentService => {
  const planDeployment = (target: EnvironmentType, strategy: DeploymentStrategy, releaseId: string): EngineeringResult<DeploymentPlan> => {
    if (target === 'production' && strategy === 'recreate') {
      return createEngineeringErrorResult(
        createEngineeringError('DEPLOYMENT_APPROVAL_REQUIRED', 'Recreate strategy not allowed for production', undefined, 'DeploymentService'),
      );
    }

    const plan: DeploymentPlan = Object.freeze({
      schemaVersion: ENGINEERING_SCHEMA_VERSION,
      deploymentId: createDeploymentId(),
      target,
      strategy,
      releaseId,
      steps: Object.freeze(['validate', 'backup', 'deploy', 'verify', 'cleanup']),
      preDeployChecks: Object.freeze(target === 'production' ? ['health-check', 'backup-verified', 'approval-confirmed'] : ['health-check']),
      postDeployTests: Object.freeze(['smoke-test', 'health-check']),
      rollbackPlan: strategy === 'blue_green' ? 'switch-traffic' : 'restore-previous',
      timeoutMs: target === 'production' ? 600000 : 300000,
      requiresApproval: target === 'production',
      createdAt: new Date().toISOString(),
      metadata: createEngineeringMetadata(),
    });

    return createEngineeringResult(plan);
  };

  const checkProductionGuard = (plan: DeploymentPlan): EngineeringResult<boolean> => {
    return createEngineeringResult(plan.requiresApproval);
  };

  return Object.freeze({ planDeployment, checkProductionGuard });
};
