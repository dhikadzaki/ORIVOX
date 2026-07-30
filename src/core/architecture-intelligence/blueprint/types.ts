export const BLUEPRINT_SCHEMA_VERSION = '1.0';

export type BlueprintType =
  | 'c4_context'
  | 'c4_container'
  | 'c4_component'
  | 'deployment'
  | 'security'
  | 'data_flow'
  | 'sequence';

export const BLUEPRINT_TYPES = Object.freeze([
  'c4_context',
  'c4_container',
  'c4_component',
  'deployment',
  'security',
  'data_flow',
  'sequence',
] as const satisfies readonly BlueprintType[]);

export type SystemContextModel = Readonly<{
  name: string;
  description: string;
  scope: string;
  externalSystems: readonly string[];
  users: readonly string[];
}>;

export type ContainerModel = Readonly<{
  name: string;
  type: string;
  technology: string;
  description: string;
  responsibilities: readonly string[];
}>;

export type ComponentModel = Readonly<{
  name: string;
  type: string;
  technology: string;
  description: string;
  responsibilities: readonly string[];
  parentContainerId: string;
}>;

export type ResponsibilityModel = Readonly<{
  id: string;
  name: string;
  description: string;
  ownerId: string;
}>;

export type InterfaceModel = Readonly<{
  protocol: string;
  format: string;
  endpoint: string;
  authentication: string;
  rateLimit?: number;
}>;

export type DependencyModel = Readonly<{
  sourceId: string;
  targetId: string;
  type: string;
  criticality: 'critical' | 'high' | 'medium' | 'low';
}>;

export type DataFlowModel = Readonly<{
  sourceId: string;
  targetId: string;
  dataType: string;
  sensitivity: string;
  encryption: string;
  volume: string;
}>;

export type DeploymentModel = Readonly<{
  environment: string;
  platform: string;
  region: string;
  scalingStrategy: string;
  haStrategy: string;
}>;

export type TrustBoundary = Readonly<{
  name: string;
  type: string;
  entities: readonly string[];
  controls: readonly string[];
}>;

export type FailureModel = Readonly<{
  mode: string;
  impact: string;
  detection: string;
  recovery: string;
}>;

export type ScalingModel = Readonly<{
  dimension: string;
  trigger: string;
  action: string;
  cooldown: number;
}>;

export type RecoveryModel = Readonly<{
  scenario: string;
  rto: string;
  rpo: string;
  procedure: string;
}>;

export type BlueprintValidation = Readonly<{
  valid: boolean;
  orphanComponents: readonly string[];
  circularDependencies: readonly string[];
  missingInterfaces: readonly string[];
  issues: readonly string[];
}>;

export type BlueprintDiff = Readonly<{
  blueprintId: string;
  sourceVersion: number;
  targetVersion: number;
  added: readonly string[];
  removed: readonly string[];
  modified: readonly string[];
}>;

export type BlueprintApproval = Readonly<{
  approved: boolean;
  approver: string;
  timestamp: string;
  comments: string;
}>;

export type Blueprint = Readonly<{
  schemaVersion: typeof BLUEPRINT_SCHEMA_VERSION;
  id: string;
  projectId: string;
  type: BlueprintType;
  version: number;
  systemContext: SystemContextModel;
  containers: readonly ContainerModel[];
  components: readonly ComponentModel[];
  responsibilities: readonly ResponsibilityModel[];
  interfaces: Readonly<Record<string, InterfaceModel>>;
  dependencies: readonly DependencyModel[];
  dataFlows: readonly DataFlowModel[];
  deployment: DeploymentModel;
  trustBoundaries: readonly TrustBoundary[];
  securityBoundaries: readonly TrustBoundary[];
  failure: readonly FailureModel[];
  scaling: readonly ScalingModel[];
  recovery: readonly RecoveryModel[];
  observability: Readonly<Record<string, string>>;
  persistence: Readonly<Record<string, string>>;
  messaging: Readonly<Record<string, string>>;
  decisions: readonly string[];
  risks: readonly string[];
  constraints: readonly string[];
  tags: readonly string[];
  createdAt: string;
  updatedAt: string;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

const sanitizeSegment = (value: string): string => {
  const normalized = value.trim().toLowerCase().replace(/[^a-z0-9]+/gu, '.').replace(/^\.+|\.+$/gu, '');
  return normalized.length > 0 ? normalized : 'ref';
};

export const deterministicBlueprintId = (projectId: string, type: BlueprintType, version: number): string =>
  `blueprint.${sanitizeSegment(projectId)}.${sanitizeSegment(type)}.v${version.toString().padStart(4, '0')}`;

export const deterministicBlueprintValidationId = (blueprintId: string): string =>
  `blueprint.validation.${sanitizeSegment(blueprintId)}`;
