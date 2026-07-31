import { ENGINEERING_SCHEMA_VERSION, type EngineeringMetadata } from '../models.js';

export type EnvironmentType = 'development' | 'staging' | 'production';

export type DeploymentStrategy = 'rolling' | 'blue_green' | 'canary' | 'recreate';

export type DeploymentPlan = Readonly<{
  schemaVersion: typeof ENGINEERING_SCHEMA_VERSION;
  deploymentId: string;
  target: EnvironmentType;
  strategy: DeploymentStrategy;
  releaseId: string;
  steps: readonly string[];
  preDeployChecks: readonly string[];
  postDeployTests: readonly string[];
  rollbackPlan: string;
  timeoutMs: number;
  requiresApproval: boolean;
  createdAt: string;
  metadata: EngineeringMetadata;
}>;

export const createDeploymentId = (id?: string): string =>
  id ?? `eng-deploy-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
