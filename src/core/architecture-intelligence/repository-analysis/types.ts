export const REPOSITORY_ANALYSIS_SCHEMA_VERSION = '1.0';

export type ArchitectureSmellType =
  | 'circular_dependency'
  | 'duplicate_responsibility'
  | 'unused_module'
  | 'god_module'
  | 'leaky_abstraction'
  | 'ambiguous_boundary'
  | 'dependency_cycle';

export const ARCHITECTURE_SMELL_TYPES = Object.freeze([
  'circular_dependency', 'duplicate_responsibility', 'unused_module', 'god_module',
  'leaky_abstraction', 'ambiguous_boundary', 'dependency_cycle',
] as const satisfies readonly ArchitectureSmellType[]);

export type RepositorySnapshot = Readonly<{
  schemaVersion: typeof REPOSITORY_ANALYSIS_SCHEMA_VERSION;
  snapshotId: string;
  projectId: string;
  branch: string;
  commitHash: string;
  timestamp: string;
  packages: readonly PackageInventory[];
  modules: readonly ModuleInventory[];
  dependencyGraph: DependencyGraph;
  importGraph: ImportGraph;
  publicApis: readonly PublicApiInventory[];
  dataStores: readonly DataStoreInventory[];
  endpoints: readonly EndpointInventory[];
  events: readonly EventInventory[];
  configs: readonly ConfigInventory[];
  tests: readonly TestInventory[];
  docs: readonly DocInventory[];
  signals: readonly ArchitectureSignal[];
  smells: readonly ArchitectureSmell[];
  risks: readonly DependencyRisk[];
  version: number;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

export type PackageInventory = Readonly<{
  packageId: string;
  name: string;
  version: string;
  type: 'internal' | 'external' | 'framework' | 'dev';
  dependencies: readonly string[];
  devDependencies: readonly string[];
  size: number;
  license?: string;
}>;

export type ModuleInventory = Readonly<{
  moduleId: string;
  packageId: string;
  name: string;
  path: string;
  exports: readonly string[];
  imports: readonly string[];
  linesOfCode: number;
  complexity: number;
  cohesionScore?: number;
  couplingScore?: number;
}>;

export type DependencyGraph = Readonly<{
  nodes: readonly string[];
  edges: readonly (readonly [string, string])[];
  adjacencyList: Readonly<Record<string, readonly string[]>>;
}>;

export type ImportGraph = Readonly<DependencyGraph & {
  externalImports: readonly string[];
  circularReferences: readonly CircularDependency[];
}>;

export type PublicApiInventory = Readonly<{
  apiId: string;
  moduleId: string;
  name: string;
  type: 'function' | 'class' | 'interface' | 'type' | 'constant' | 'component';
  visibility: 'public' | 'internal' | 'private';
  signature: string;
  docComment?: string;
}>;

export type DataStoreInventory = Readonly<{
  storeId: string;
  moduleId: string;
  type: 'database' | 'cache' | 'file' | 'queue' | 'event_store';
  name: string;
  operations: readonly ('create' | 'read' | 'update' | 'delete')[];
  entities: readonly string[];
  connectionRef?: string;
}>;

export type EndpointInventory = Readonly<{
  endpointId: string;
  moduleId: string;
  method: string;
  path: string;
  controller: string;
  handler: string;
  middleware: readonly string[];
  authenticated: boolean;
  authorized: boolean;
}>;

export type EventInventory = Readonly<{
  eventId: string;
  moduleId: string;
  name: string;
  type: 'domain' | 'integration' | 'system' | 'custom';
  producers: readonly string[];
  consumers: readonly string[];
  schemaRef?: string;
}>;

export type ConfigInventory = Readonly<{
  configId: string;
  moduleId: string;
  name: string;
  type: 'environment' | 'feature_flag' | 'application' | 'secret';
  defaultValue?: string;
  description?: string;
}>;

export type TestInventory = Readonly<{
  testId: string;
  moduleId: string;
  name: string;
  type: 'unit' | 'integration' | 'e2e' | 'performance' | 'security';
  coverage: number;
  assertions: number;
  automated: boolean;
}>;

export type DocInventory = Readonly<{
  docId: string;
  moduleId: string;
  name: string;
  type: 'readme' | 'api' | 'architecture' | 'setup' | 'contract' | 'adr';
  path: string;
  format: string;
  lastUpdated?: string;
}>;

export type ArchitectureSignal = Readonly<{
  signalId: string;
  moduleId: string;
  type: 'module_responsibility' | 'potential_boundary' | 'cohesion_indicator' | 'coupling_indicator';
  description: string;
  confidence: number;
  evidence: readonly RepositoryEvidence[];
}>;

export type ModuleBoundary = Readonly<{
  boundaryId: string;
  name: string;
  moduleIds: readonly string[];
  rationale: string;
  signalIds: readonly string[];
  confidence: number;
}>;

export type CircularDependency = Readonly<{
  cycleId: string;
  modules: readonly string[];
  path: readonly (readonly [string, string])[];
  severity: 'high' | 'medium' | 'low';
  recommendation?: string;
}>;

export type DuplicateResponsibility = Readonly<{
  duplicateId: string;
  responsibility: string;
  modules: readonly string[];
  overlapPercentage: number;
  recommendation?: string;
}>;

export type UnusedModule = Readonly<{
  moduleId: string;
  name: string;
  path: string;
  lastReferenced?: string;
  reason: string;
  removalRisk: 'high' | 'medium' | 'low';
}>;

export type ArchitectureSmell = Readonly<{
  smellId: string;
  type: ArchitectureSmellType;
  description: string;
  location: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  affectedModules: readonly string[];
  evidence: readonly RepositoryEvidence[];
  recommendation?: string;
}>;

export type DependencyRisk = Readonly<{
  riskId: string;
  dependencyName: string;
  type: 'outdated' | 'unstable' | 'unlicensed' | 'abandoned' | 'security_issue';
  severity: 'critical' | 'high' | 'medium' | 'low';
  description: string;
  recommendation?: string;
}>;

export type RepositoryEvidence = Readonly<{
  evidenceId: string;
  source: string;
  description: string;
  filePath: string;
  lineNumber?: number;
  snippet?: string;
}>;

const sanitizeSegment = (value: string): string => {
  const normalized = value.trim().toLowerCase().replace(/[^a-z0-9]+/gu, '.').replace(/^\.+|\.+$/gu, '');
  return normalized.length > 0 ? normalized : 'ref';
};

export const deterministicSnapshotId = (projectId: string, branch: string, commitHash: string): string =>
  `repo.snapshot.${sanitizeSegment(projectId)}.${sanitizeSegment(branch)}.${sanitizeSegment(commitHash)}`;

export const deterministicModuleId = (packageId: string, path: string): string =>
  `repo.module.${sanitizeSegment(packageId)}.${sanitizeSegment(path)}`;

export const deterministicSmellId = (projectId: string, type: ArchitectureSmellType, index: number): string =>
  `repo.smell.${sanitizeSegment(projectId)}.${sanitizeSegment(type)}.${index.toString().padStart(3, '0')}`;

export const deterministicBoundaryId = (projectId: string, name: string): string =>
  `repo.boundary.${sanitizeSegment(projectId)}.${sanitizeSegment(name)}`;

export const deterministicSignalId = (projectId: string, moduleId: string, type: string, index: number): string =>
  `repo.signal.${sanitizeSegment(projectId)}.${sanitizeSegment(moduleId)}.${sanitizeSegment(type)}.${index.toString().padStart(3, '0')}`;

export const deterministicRiskId = (projectId: string, dependencyName: string): string =>
  `repo.risk.${sanitizeSegment(projectId)}.${sanitizeSegment(dependencyName)}`;
