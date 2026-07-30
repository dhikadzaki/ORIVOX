export const DEPLOYMENT_SCHEMA_VERSION = '1.0';

export type EnvironmentModel = Readonly<{
  schemaVersion: typeof DEPLOYMENT_SCHEMA_VERSION;
  environmentId: string;
  projectId: string;
  name: string;
  type: EnvironmentType;
  regions: readonly RegionModel[];
  zones: readonly AvailabilityZoneModel[];
  tags: readonly string[];
  version: number;
  createdAt: string;
  updatedAt: string;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

export type EnvironmentType = 'development' | 'staging' | 'production' | 'dr' | 'sandbox' | 'testing' | 'training';

export const ENVIRONMENT_TYPES = Object.freeze([
  'development', 'staging', 'production', 'dr', 'sandbox', 'testing', 'training',
] as const satisfies readonly EnvironmentType[]);

export type RegionModel = Readonly<{
  regionId: string;
  name: string;
  provider: string;
  location: string;
  complianceZones: readonly string[];
  disasterRecovery: boolean;
}>;

export type AvailabilityZoneModel = Readonly<{
  zoneId: string;
  name: string;
  regionId: string;
  provider: string;
  capacityReserved: boolean;
}>;

export type NetworkZone = Readonly<{
  zoneId: string;
  name: string;
  cidr: string;
  publicAccess: boolean;
  allowedSources: readonly string[];
  networkAcls: readonly NetworkAclRule[];
}>;

export type NetworkAclRule = Readonly<{
  ruleNumber: number;
  direction: TrafficDirection;
  protocol: string;
  portRange: string;
  source: string;
  destination: string;
  action: 'allow' | 'deny';
}>;

export type TrafficDirection = 'inbound' | 'outbound';

export type DeploymentUnit = Readonly<{
  schemaVersion: typeof DEPLOYMENT_SCHEMA_VERSION;
  unitId: string;
  projectId: string;
  name: string;
  type: DeploymentUnitType;
  runtimeDeps: readonly string[];
  configBoundary: string;
  secretBoundary: string;
  tags: readonly string[];
  version: number;
  createdAt: string;
  updatedAt: string;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

export type DeploymentUnitType =
  | 'service' | 'worker' | 'function' | 'cron' | 'daemon'
  | 'sidecar' | 'init_container' | 'batch_job' | 'web';

export type InfrastructureComponent = Readonly<{
  schemaVersion: typeof DEPLOYMENT_SCHEMA_VERSION;
  componentId: string;
  projectId: string;
  name: string;
  type: InfrastructureType;
  provider: string;
  region: string;
  zone: string;
  config: Readonly<Record<string, string | number | boolean | null>>;
  tags: readonly string[];
  version: number;
  createdAt: string;
  updatedAt: string;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

export type InfrastructureType =
  | 'compute' | 'storage' | 'network' | 'database' | 'cache'
  | 'load_balancer' | 'dns' | 'cdn' | 'firewall' | 'vpn'
  | 'container_orchestrator' | 'service_mesh' | 'api_gateway' | 'message_broker';

export type ServiceTopology = Readonly<{
  topologyId: string;
  projectId: string;
  services: readonly DeploymentUnit[];
  dependencies: readonly ServiceDependency[];
  externalDependencies: readonly string[];
}>;

export type ServiceDependency = Readonly<{
  sourceUnitId: string;
  targetUnitId: string;
  protocol: string;
  port: number;
  criticality: DependencyCriticality;
  slaImpact: string;
}>;

export type DependencyCriticality = 'critical' | 'high' | 'medium' | 'low';

export type DeploymentTopology = Readonly<{
  topologyId: string;
  projectId: string;
  environments: readonly EnvironmentModel[];
  components: readonly InfrastructureComponent[];
  networkZones: readonly NetworkZone[];
  mapping: Readonly<Record<string, string>>;
}>;

export type ScalingPolicy = Readonly<{
  policyId: string;
  unitId: string;
  metric: ScalingMetric;
  threshold: number;
  minInstances: number;
  maxInstances: number;
  cooldownSeconds: number;
  direction: ScalingDirection;
}>;

export type ScalingMetric = 'cpu' | 'memory' | 'requests_per_second' | 'concurrent_requests' | 'queue_depth' | 'custom';

export type ScalingDirection = 'horizontal' | 'vertical';

export type HealthModel = Readonly<{
  endpoint: string;
  intervalSeconds: number;
  timeoutSeconds: number;
  healthyThreshold: number;
  unhealthyThreshold: number;
  expectedStatusCodes: readonly number[];
}>;

export type ReadinessModel = Readonly<{
  endpoint: string;
  intervalSeconds: number;
  timeoutSeconds: number;
  dependencies: readonly string[];
  preconditions: readonly string[];
}>;

export type LivenessModel = Readonly<{
  endpoint: string;
  intervalSeconds: number;
  timeoutSeconds: number;
  failureThreshold: number;
  restartPolicy: RestartPolicy;
}>;

export type RestartPolicy = 'always' | 'on_failure' | 'never';

export type BackupTopology = Readonly<{
  policyId: string;
  unitId: string;
  backupType: BackupType;
  schedule: string;
  retentionDays: number;
  target: string;
  encryptionEnabled: boolean;
  validationEnabled: boolean;
}>;

export type BackupType = 'full' | 'incremental' | 'differential' | 'snapshot';

export type RecoveryTopology = Readonly<{
  planId: string;
  unitId: string;
  rpoMinutes: number;
  rtoMinutes: number;
  recoveryProcedure: string;
  failedOverRegion?: string;
  lastTested?: string;
  testResult: TestResult;
}>;

export type TestResult = 'passed' | 'failed' | 'not_tested' | 'partial';

export type DisasterScenario = Readonly<{
  scenarioId: string;
  name: string;
  type: DisasterType;
  impact: string;
  probability: DisasterProbability;
  recoveryPlanId: string;
  tested: boolean;
  lastTested?: string;
}>;

export type DisasterType = 'region_outage' | 'zone_outage' | 'data_corruption' | 'security_breach' | 'vendor_outage' | 'network_partition';

export type DisasterProbability = 'very_low' | 'low' | 'medium' | 'high' | 'very_high';

export type DeploymentStrategy = Readonly<{
  strategyId: string;
  name: string;
  type: DeploymentStrategyType;
  description: string;
  rollback: RollbackStrategy;
  release: ReleaseStrategy;
  tags: readonly string[];
}>;

export type DeploymentStrategyType = 'rolling' | 'blue_green' | 'canary' | 'recreate' | 'shadow' | 'feature_flag';

export type RollbackStrategy = Readonly<{
  automatic: boolean;
  trigger: string;
  procedure: string;
  maxDurationMinutes: number;
  validationSteps: readonly string[];
}>;

export type ReleaseStrategy = Readonly<{
  releaseCadence: ReleaseCadence;
  approvalRequired: boolean;
  approvalGate: readonly string[];
  changeFreezeWindows: readonly string[];
  notificationChannels: readonly string[];
}>;

export type ReleaseCadence = 'continuous' | 'daily' | 'weekly' | 'biweekly' | 'monthly' | 'quarterly' | 'manual';

export type SinglePointOfFailure = Readonly<{
  pointId: string;
  unitId: string;
  description: string;
  impact: string;
  mitigation: string;
  severity: FailureSeverity;
}>;

export type FailureSeverity = 'critical' | 'high' | 'medium' | 'low';

export type OperationalGap = Readonly<{
  gapId: string;
  description: string;
  category: OperationalGapCategory;
  impact: string;
  recommendation: string;
  priority: GapPriority;
}>;

export type OperationalGapCategory =
  | 'monitoring' | 'alerting' | 'logging' | 'backup' | 'recovery'
  | 'scaling' | 'security' | 'compliance' | 'cost' | 'documentation';

export type GapPriority = 'critical' | 'high' | 'medium' | 'low';

const sanitizeSegment = (value: string): string => {
  const normalized = value.trim().toLowerCase().replace(/[^a-z0-9]+/gu, '.').replace(/^\.+|\.+$/gu, '');
  return normalized.length > 0 ? normalized : 'ref';
};

export const deterministicEnvironmentId = (projectId: string, name: string): string =>
  `dep.env.${sanitizeSegment(projectId)}.${sanitizeSegment(name)}`;

export const deterministicDeploymentUnitId = (projectId: string, name: string): string =>
  `dep.unit.${sanitizeSegment(projectId)}.${sanitizeSegment(name)}`;

export const deterministicInfrastructureComponentId = (projectId: string, name: string): string =>
  `dep.component.${sanitizeSegment(projectId)}.${sanitizeSegment(name)}`;

export const deterministicServiceTopologyId = (projectId: string): string =>
  `dep.topology.service.${sanitizeSegment(projectId)}`;

export const deterministicDeploymentTopologyId = (projectId: string): string =>
  `dep.topology.deployment.${sanitizeSegment(projectId)}`;

export const deterministicScalingPolicyId = (projectId: string, index: number): string =>
  `dep.scaling.${sanitizeSegment(projectId)}.${index.toString().padStart(3, '0')}`;

export const deterministicBackupPolicyId = (projectId: string, index: number): string =>
  `dep.backup.${sanitizeSegment(projectId)}.${index.toString().padStart(3, '0')}`;

export const deterministicRecoveryPlanId = (projectId: string, index: number): string =>
  `dep.recovery.${sanitizeSegment(projectId)}.${index.toString().padStart(3, '0')}`;

export const deterministicDisasterScenarioId = (projectId: string, name: string): string =>
  `dep.disaster.${sanitizeSegment(projectId)}.${sanitizeSegment(name)}`;

export const deterministicDeploymentStrategyId = (projectId: string, name: string): string =>
  `dep.strategy.${sanitizeSegment(projectId)}.${sanitizeSegment(name)}`;

export const deterministicSpofId = (projectId: string, index: number): string =>
  `dep.spof.${sanitizeSegment(projectId)}.${index.toString().padStart(3, '0')}`;

export const deterministicOperationalGapId = (projectId: string, index: number): string =>
  `dep.gap.${sanitizeSegment(projectId)}.${index.toString().padStart(3, '0')}`;
