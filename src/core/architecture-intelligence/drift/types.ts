export const DRIFT_SCHEMA_VERSION = '1.0';

export type DriftType =
  | 'STRUCTURAL' | 'DEPENDENCY' | 'INTERFACE' | 'DATA' | 'DEPLOYMENT'
  | 'SECURITY' | 'CONFIGURATION' | 'DOCUMENTATION' | 'POLICY' | 'TECHNOLOGY';

export const DRIFT_TYPES = Object.freeze([
  'STRUCTURAL', 'DEPENDENCY', 'INTERFACE', 'DATA', 'DEPLOYMENT',
  'SECURITY', 'CONFIGURATION', 'DOCUMENTATION', 'POLICY', 'TECHNOLOGY',
] as const satisfies readonly DriftType[]);

export const isDriftType = (value: unknown): value is DriftType =>
  typeof value === 'string' && DRIFT_TYPES.includes(value as DriftType);

export type DriftSeverity = 'critical' | 'high' | 'medium' | 'low' | 'info';

export const DRIFT_SEVERITIES = Object.freeze([
  'critical', 'high', 'medium', 'low', 'info',
] as const satisfies readonly DriftSeverity[]);

export const isDriftSeverity = (value: unknown): value is DriftSeverity =>
  typeof value === 'string' && DRIFT_SEVERITIES.includes(value as DriftSeverity);

export type DriftStatus = 'detected' | 'accepted' | 'resolved' | 'superseded';

export const DRIFT_STATUSES = Object.freeze([
  'detected', 'accepted', 'resolved', 'superseded',
] as const satisfies readonly DriftStatus[]);

export const isDriftStatus = (value: unknown): value is DriftStatus =>
  typeof value === 'string' && DRIFT_STATUSES.includes(value as DriftStatus);

export type ArchitectureBaseline = Readonly<{
  schemaVersion: typeof DRIFT_SCHEMA_VERSION;
  baselineId: string;
  projectId: string;
  snapshot: string;
  version: number;
  approvedAt: string;
  createdAt: string;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

export type ObservedArchitectureSnapshot = Readonly<{
  schemaVersion: typeof DRIFT_SCHEMA_VERSION;
  snapshotId: string;
  projectId: string;
  timestamp: string;
  structure: Readonly<Record<string, unknown>>;
  dependencies: Readonly<Record<string, unknown>>;
  interfaces: Readonly<Record<string, unknown>>;
  data: Readonly<Record<string, unknown>>;
  deployment: Readonly<Record<string, unknown>>;
  security: Readonly<Record<string, unknown>>;
  config: Readonly<Record<string, unknown>>;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

export type Drift = Readonly<{
  schemaVersion: typeof DRIFT_SCHEMA_VERSION;
  driftId: string;
  type: DriftType;
  severity: DriftSeverity;
  evidence: string;
  status: DriftStatus;
  source: string;
  target: string;
  detectedAt: string;
  resolvedAt?: string;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

export type AcceptedDrift = Readonly<{
  driftId: string;
  acceptedBy: string;
  acceptedAt: string;
  rationale: string;
}>;

export type UnauthorizedDrift = Readonly<{
  driftId: string;
  detectedAt: string;
  description: string;
  impact: string;
  requiresApproval: boolean;
}>;

export type StructuralComparison = Readonly<{
  baselineStructure: string;
  observedStructure: string;
  differences: readonly string[];
}>;

export type DependencyComparison = Readonly<{
  baselineDependencies: readonly string[];
  observedDependencies: readonly string[];
  added: readonly string[];
  removed: readonly string[];
  changed: readonly string[];
}>;

export type ApiComparison = Readonly<{
  baselineEndpoints: readonly string[];
  observedEndpoints: readonly string[];
  added: readonly string[];
  removed: readonly string[];
  changed: readonly string[];
}>;

export type SchemaComparison = Readonly<{
  baselineSchema: string;
  observedSchema: string;
  differences: readonly string[];
}>;

export type DeploymentComparison = Readonly<{
  baselineDeployment: string;
  observedDeployment: string;
  differences: readonly string[];
}>;

export type SecurityBoundaryComparison = Readonly<{
  baselineBoundaries: readonly string[];
  observedBoundaries: readonly string[];
  violations: readonly string[];
}>;

export type ConfigComparison = Readonly<{
  baselineConfig: Readonly<Record<string, unknown>>;
  observedConfig: Readonly<Record<string, unknown>>;
  differences: readonly string[];
}>;

export type DocComparison = Readonly<{
  baselineDocs: readonly string[];
  observedDocs: readonly string[];
  missing: readonly string[];
  outdated: readonly string[];
}>;

export type DriftSuppressionRule = Readonly<{
  ruleId: string;
  projectId: string;
  driftType: DriftType;
  pattern: string;
  reason: string;
  expiresAt?: string;
}>;

export type DriftResolution = Readonly<{
  resolutionId: string;
  driftId: string;
  action: string;
  resolvedBy: string;
  resolvedAt: string;
  verificationStatus: 'pending' | 'verified' | 'failed';
}>;

export type FitnessFunction = Readonly<{
  functionId: string;
  projectId: string;
  name: string;
  description: string;
  expression: string;
  target: number;
  actual: number;
  passing: boolean;
}>;

export type PolicyFitnessCheck = Readonly<{
  checkId: string;
  policyId: string;
  result: 'pass' | 'fail' | 'warning';
  details: string;
  checkedAt: string;
}>;

export type DriftMetrics = Readonly<{
  projectId: string;
  totalDrifts: number;
  openDrifts: number;
  acceptedDrifts: number;
  resolvedDrifts: number;
  criticalDrifts: number;
  averageResolutionTimeMs: number;
}>;

export type DriftBaseline = Readonly<{
  schemaVersion: typeof DRIFT_SCHEMA_VERSION;
  baselineId: string;
  projectId: string;
  snapshot: string;
  version: number;
  approvedAt: string;
  createdAt: string;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

const sanitizeSegment = (value: string): string => {
  const normalized = value.trim().toLowerCase().replace(/[^a-z0-9]+/gu, '.').replace(/^\.+|\.+$/gu, '');
  return normalized.length > 0 ? normalized : 'ref';
};

export const deterministicBaselineId = (projectId: string, version: number): string =>
  `baseline.${sanitizeSegment(projectId)}.v${version.toString().padStart(4, '0')}`;

export const deterministicDriftSnapshotId = (projectId: string, index: number): string =>
  `snapshot.${sanitizeSegment(projectId)}.${index.toString().padStart(3, '0')}`;

export const deterministicDriftId = (projectId: string, index: number): string =>
  `drift.${sanitizeSegment(projectId)}.${index.toString().padStart(3, '0')}`;

export const deterministicSuppressionRuleId = (projectId: string, index: number): string =>
  `suppress.${sanitizeSegment(projectId)}.${index.toString().padStart(3, '0')}`;

export const deterministicResolutionId = (driftId: string): string =>
  `resolution.${sanitizeSegment(driftId)}`;

export const deterministicFitnessFunctionId = (projectId: string, name: string): string =>
  `fitness.${sanitizeSegment(projectId)}.${sanitizeSegment(name)}`;
