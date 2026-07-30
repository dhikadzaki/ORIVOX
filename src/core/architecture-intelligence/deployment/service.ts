import type {
  EnvironmentModel, DeploymentUnit, InfrastructureComponent, ServiceTopology, DeploymentTopology,
  ScalingPolicy, BackupTopology, RecoveryTopology, DisasterScenario, DeploymentStrategy,
  SinglePointOfFailure, OperationalGap,
} from './types.js';
import { DEPLOYMENT_SCHEMA_VERSION, deterministicEnvironmentId, deterministicDeploymentUnitId, deterministicInfrastructureComponentId } from './types.js';
import type { EnvironmentType, DeploymentUnitType, InfrastructureType, RegionModel, AvailabilityZoneModel } from './types.js';

export interface DeploymentRepository {
  saveEnvironment(environment: EnvironmentModel): Promise<void>;
  loadEnvironment(environmentId: string): Promise<EnvironmentModel | null>;
  listEnvironments(projectId: string): Promise<readonly EnvironmentModel[]>;
  saveDeploymentUnit(unit: DeploymentUnit): Promise<void>;
  loadDeploymentUnit(unitId: string): Promise<DeploymentUnit | null>;
  listDeploymentUnits(projectId: string): Promise<readonly DeploymentUnit[]>;
  saveInfrastructureComponent(component: InfrastructureComponent): Promise<void>;
  loadInfrastructureComponent(componentId: string): Promise<InfrastructureComponent | null>;
  listInfrastructureComponents(projectId: string): Promise<readonly InfrastructureComponent[]>;
  saveServiceTopology(topology: ServiceTopology): Promise<void>;
  loadServiceTopology(topologyId: string): Promise<ServiceTopology | null>;
  saveDeploymentTopology(topology: DeploymentTopology): Promise<void>;
  loadDeploymentTopology(topologyId: string): Promise<DeploymentTopology | null>;
  saveScalingPolicy(policy: ScalingPolicy): Promise<void>;
  listScalingPolicies(projectId: string): Promise<readonly ScalingPolicy[]>;
  saveBackupPolicy(policy: BackupTopology): Promise<void>;
  listBackupPolicies(projectId: string): Promise<readonly BackupTopology[]>;
  saveRecoveryPlan(plan: RecoveryTopology): Promise<void>;
  listRecoveryPlans(projectId: string): Promise<readonly RecoveryTopology[]>;
  saveDisasterScenario(scenario: DisasterScenario): Promise<void>;
  listDisasterScenarios(projectId: string): Promise<readonly DisasterScenario[]>;
  saveDeploymentStrategy(strategy: DeploymentStrategy): Promise<void>;
  listDeploymentStrategies(projectId: string): Promise<readonly DeploymentStrategy[]>;
  saveSpof(spof: SinglePointOfFailure): Promise<void>;
  listSpofs(projectId: string): Promise<readonly SinglePointOfFailure[]>;
  saveOperationalGap(gap: OperationalGap): Promise<void>;
  listOperationalGaps(projectId: string): Promise<readonly OperationalGap[]>;
}

export type CreateEnvironmentInput = Readonly<{
  projectId: string;
  name: string;
  type: EnvironmentType;
  regions: readonly RegionModel[];
  zones: readonly AvailabilityZoneModel[];
  tags?: readonly string[];
  timestamp?: string;
}>;

export type CreateDeploymentUnitInput = Readonly<{
  projectId: string;
  name: string;
  type: DeploymentUnitType;
  runtimeDeps?: readonly string[];
  configBoundary: string;
  secretBoundary: string;
  tags?: readonly string[];
  timestamp?: string;
}>;

export type CreateInfrastructureComponentInput = Readonly<{
  projectId: string;
  name: string;
  type: InfrastructureType;
  provider: string;
  region: string;
  zone: string;
  config?: Readonly<Record<string, string | number | boolean | null>>;
  tags?: readonly string[];
  timestamp?: string;
}>;

export interface DeploymentService {
  createEnvironment(input: CreateEnvironmentInput): Promise<EnvironmentModel>;
  createDeploymentUnit(input: CreateDeploymentUnitInput): Promise<DeploymentUnit>;
  createInfrastructureComponent(input: CreateInfrastructureComponentInput): Promise<InfrastructureComponent>;
  listEnvironments(projectId: string): Promise<readonly EnvironmentModel[]>;
  listDeploymentUnits(projectId: string): Promise<readonly DeploymentUnit[]>;
  listInfrastructureComponents(projectId: string): Promise<readonly InfrastructureComponent[]>;
}

export const createDeploymentService = (
  repo: DeploymentRepository,
): DeploymentService => {
  const createEnvironment = async (input: CreateEnvironmentInput): Promise<EnvironmentModel> => {
    const timestamp = input.timestamp ?? new Date().toISOString();
    const environmentId = deterministicEnvironmentId(input.projectId, input.name);
    const environment: EnvironmentModel = Object.freeze({
      schemaVersion: DEPLOYMENT_SCHEMA_VERSION,
      environmentId,
      projectId: input.projectId,
      name: input.name.trim(),
      type: input.type,
      regions: Object.freeze(input.regions.map(r => Object.freeze({ ...r, complianceZones: Object.freeze([...r.complianceZones]) }))),
      zones: Object.freeze(input.zones.map(z => Object.freeze({ ...z }))),
      tags: input.tags ? Object.freeze([...input.tags]) : Object.freeze([]),
      version: 1,
      createdAt: timestamp,
      updatedAt: timestamp,
      metadata: Object.freeze({}),
    });
    await repo.saveEnvironment(environment);
    return environment;
  };

  const createDeploymentUnit = async (input: CreateDeploymentUnitInput): Promise<DeploymentUnit> => {
    const timestamp = input.timestamp ?? new Date().toISOString();
    const unitId = deterministicDeploymentUnitId(input.projectId, input.name);
    const unit: DeploymentUnit = Object.freeze({
      schemaVersion: DEPLOYMENT_SCHEMA_VERSION,
      unitId,
      projectId: input.projectId,
      name: input.name.trim(),
      type: input.type,
      runtimeDeps: input.runtimeDeps ? Object.freeze([...input.runtimeDeps]) : Object.freeze([]),
      configBoundary: input.configBoundary.trim(),
      secretBoundary: input.secretBoundary.trim(),
      tags: input.tags ? Object.freeze([...input.tags]) : Object.freeze([]),
      version: 1,
      createdAt: timestamp,
      updatedAt: timestamp,
      metadata: Object.freeze({}),
    });
    await repo.saveDeploymentUnit(unit);
    return unit;
  };

  const createInfrastructureComponent = async (input: CreateInfrastructureComponentInput): Promise<InfrastructureComponent> => {
    const timestamp = input.timestamp ?? new Date().toISOString();
    const componentId = deterministicInfrastructureComponentId(input.projectId, input.name);
    const component: InfrastructureComponent = Object.freeze({
      schemaVersion: DEPLOYMENT_SCHEMA_VERSION,
      componentId,
      projectId: input.projectId,
      name: input.name.trim(),
      type: input.type,
      provider: input.provider.trim(),
      region: input.region.trim(),
      zone: input.zone.trim(),
      config: input.config ? Object.freeze({ ...input.config }) : Object.freeze({}),
      tags: input.tags ? Object.freeze([...input.tags]) : Object.freeze([]),
      version: 1,
      createdAt: timestamp,
      updatedAt: timestamp,
      metadata: Object.freeze({}),
    });
    await repo.saveInfrastructureComponent(component);
    return component;
  };

  const listEnvironments = async (projectId: string): Promise<readonly EnvironmentModel[]> =>
    repo.listEnvironments(projectId);

  const listDeploymentUnits = async (projectId: string): Promise<readonly DeploymentUnit[]> =>
    repo.listDeploymentUnits(projectId);

  const listInfrastructureComponents = async (projectId: string): Promise<readonly InfrastructureComponent[]> =>
    repo.listInfrastructureComponents(projectId);

  return Object.freeze({ createEnvironment, createDeploymentUnit, createInfrastructureComponent, listEnvironments, listDeploymentUnits, listInfrastructureComponents }) satisfies DeploymentService;
};
