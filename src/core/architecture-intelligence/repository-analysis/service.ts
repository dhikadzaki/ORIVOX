import type {
  RepositorySnapshot, PackageInventory, ModuleInventory, DependencyGraph,
  ImportGraph, PublicApiInventory, DataStoreInventory, EndpointInventory,
  EventInventory, ConfigInventory, TestInventory, DocInventory,
  ArchitectureSignal, CircularDependency,
  ArchitectureSmell, DependencyRisk, RepositoryEvidence, ModuleBoundary,
} from './types.js';
import {
  REPOSITORY_ANALYSIS_SCHEMA_VERSION, deterministicSnapshotId,
  deterministicSmellId, deterministicBoundaryId, deterministicSignalId, deterministicRiskId,
} from './types.js';

export interface RepositoryAnalysisRepository {
  existsSnapshot(snapshotId: string): Promise<boolean>;
  loadSnapshot(snapshotId: string): Promise<RepositorySnapshot | null>;
  saveSnapshot(snapshot: RepositorySnapshot): Promise<void>;
  listSnapshotsByProject(projectId: string): Promise<readonly RepositorySnapshot[]>;
  deleteSnapshot(snapshotId: string): Promise<boolean>;

  saveSmell(smell: ArchitectureSmell): Promise<void>;
  listSmellsByProject(projectId: string): Promise<readonly ArchitectureSmell[]>;
  deleteSmell(smellId: string): Promise<boolean>;
}

export type AnalyzeRepositoryInput = Readonly<{
  projectId: string;
  branch: string;
  commitHash: string;
  packages?: readonly PackageInventory[];
  modules?: readonly ModuleInventory[];
  publicApis?: readonly PublicApiInventory[];
  dataStores?: readonly DataStoreInventory[];
  endpoints?: readonly EndpointInventory[];
  events?: readonly EventInventory[];
  configs?: readonly ConfigInventory[];
  tests?: readonly TestInventory[];
  docs?: readonly DocInventory[];
  timestamp?: string;
}>;

export interface RepositoryAnalysisService {
  analyzeRepository(input: AnalyzeRepositoryInput): Promise<RepositorySnapshot>;
  getSnapshot(snapshotId: string): Promise<RepositorySnapshot | null>;
  listSnapshots(projectId: string): Promise<readonly RepositorySnapshot[]>;
  detectArchitectureSmells(snapshot: RepositorySnapshot): Promise<readonly ArchitectureSmell[]>;
  detectModuleBoundaries(snapshot: RepositorySnapshot): Promise<readonly ModuleBoundary[]>;
  assessDependencyRisks(snapshot: RepositorySnapshot): Promise<readonly DependencyRisk[]>;
  generateEvidence(snapshot: RepositorySnapshot): Promise<readonly ArchitectureSignal[]>;
}

export const createRepositoryAnalysisService = (
  repo: RepositoryAnalysisRepository,
): RepositoryAnalysisService => {
  const buildDependencyGraph = (
    modules: readonly ModuleInventory[],
  ): DependencyGraph => {
    const nodes = modules.map((m) => m.moduleId);
    const edges: [string, string][] = [];

    for (const mod of modules) {
      for (const imp of mod.imports) {
        const target = modules.find((m) => m.name === imp || m.path === imp);
        if (target) {
          edges.push([mod.moduleId, target.moduleId]);
        }
      }
    }

    const adjacencyList: Record<string, readonly string[]> = {};
    for (const node of nodes) {
      adjacencyList[node] = Object.freeze(
        edges.filter(([src]) => src === node).map(([, tgt]) => tgt),
      );
    }

    return Object.freeze({
      nodes: Object.freeze(nodes),
      edges: Object.freeze(edges),
      adjacencyList: Object.freeze(adjacencyList),
    });
  };

  const analyzeRepository = async (input: AnalyzeRepositoryInput): Promise<RepositorySnapshot> => {
    const timestamp = input.timestamp ?? new Date().toISOString();
    const snapshotId = deterministicSnapshotId(input.projectId, input.branch, input.commitHash);

    const packages = input.packages ?? Object.freeze([]);
    const modules = input.modules ?? Object.freeze([]);
    const dependencyGraph = buildDependencyGraph(modules);
    const circularRefs: CircularDependency[] = [];
    const mainModules = modules.map((m) => m.moduleId);

    for (let i = 0; i < mainModules.length; i++) {
      for (let j = i + 1; j < mainModules.length; j++) {
        const aEdges = dependencyGraph.adjacencyList[mainModules[i]] ?? Object.freeze([]);
        const bEdges = dependencyGraph.adjacencyList[mainModules[j]] ?? Object.freeze([]);
        if (aEdges.includes(mainModules[j]) && bEdges.includes(mainModules[i])) {
          const path: readonly (readonly [string, string])[] = Object.freeze([
            Object.freeze([mainModules[i], mainModules[j]] as [string, string]),
            Object.freeze([mainModules[j], mainModules[i]] as [string, string]),
          ]);
          circularRefs.push(Object.freeze({
            cycleId: `cycle.${mainModules[i]}.${mainModules[j]}`,
            modules: Object.freeze([mainModules[i], mainModules[j]]),
            path,
            severity: 'medium' as const,
            recommendation: 'Consider extracting shared dependency or merging modules',
          }));
        }
      }
    }

    const importGraph: ImportGraph = Object.freeze({
      ...dependencyGraph,
      externalImports: Object.freeze(modules.flatMap((m) => m.imports.filter((imp) => !modules.some((mod) => mod.name === imp)))),
      circularReferences: Object.freeze(circularRefs),
    });

    const snapshot: RepositorySnapshot = Object.freeze({
      schemaVersion: REPOSITORY_ANALYSIS_SCHEMA_VERSION,
      snapshotId,
      projectId: input.projectId,
      branch: input.branch,
      commitHash: input.commitHash,
      timestamp,
      packages: Object.freeze([...packages]),
      modules: Object.freeze([...modules]),
      dependencyGraph,
      importGraph,
      publicApis: input.publicApis ? Object.freeze([...input.publicApis]) : Object.freeze([]),
      dataStores: input.dataStores ? Object.freeze([...input.dataStores]) : Object.freeze([]),
      endpoints: input.endpoints ? Object.freeze([...input.endpoints]) : Object.freeze([]),
      events: input.events ? Object.freeze([...input.events]) : Object.freeze([]),
      configs: input.configs ? Object.freeze([...input.configs]) : Object.freeze([]),
      tests: input.tests ? Object.freeze([...input.tests]) : Object.freeze([]),
      docs: input.docs ? Object.freeze([...input.docs]) : Object.freeze([]),
      signals: Object.freeze([]),
      smells: Object.freeze([]),
      risks: Object.freeze([]),
      version: 1,
      metadata: Object.freeze({}),
    });

    await repo.saveSnapshot(snapshot);
    return snapshot;
  };

  const getSnapshot = async (snapshotId: string): Promise<RepositorySnapshot | null> => {
    return repo.loadSnapshot(snapshotId);
  };

  const listSnapshots = async (projectId: string): Promise<readonly RepositorySnapshot[]> => {
    return repo.listSnapshotsByProject(projectId);
  };

  const detectArchitectureSmells = async (snapshot: RepositorySnapshot): Promise<readonly ArchitectureSmell[]> => {
    const smells: ArchitectureSmell[] = [];

    for (const cycle of snapshot.importGraph.circularReferences) {
      smells.push(Object.freeze({
        smellId: deterministicSmellId(snapshot.projectId, 'circular_dependency', smells.length + 1),
        type: 'circular_dependency' as const,
        description: `Circular dependency detected between ${cycle.modules.join(' and ')}`,
        location: cycle.modules.join(' <-> '),
        severity: cycle.severity,
        affectedModules: Object.freeze([...cycle.modules]),
        evidence: Object.freeze([]),
        recommendation: cycle.recommendation,
      }));
    }

    for (const mod of snapshot.modules) {
      if (mod.linesOfCode > 1000) {
        smells.push(Object.freeze({
          smellId: deterministicSmellId(snapshot.projectId, 'god_module', smells.length + 1),
          type: 'god_module' as const,
          description: `Module "${mod.name}" has ${mod.linesOfCode} lines of code`,
          location: mod.path,
          severity: 'medium' as const,
          affectedModules: Object.freeze([mod.moduleId]),
          evidence: Object.freeze([]),
          recommendation: 'Consider splitting module into smaller focused modules',
        }));
      }
    }

    return Object.freeze(smells);
  };

  const detectModuleBoundaries = async (snapshot: RepositorySnapshot): Promise<readonly ModuleBoundary[]> => {
    const boundaries: ModuleBoundary[] = [];

    for (const pkg of snapshot.packages) {
      if (pkg.type === 'internal') {
        const moduleList = snapshot.modules.filter((m) => m.packageId === pkg.packageId);
        boundaries.push(Object.freeze({
          boundaryId: deterministicBoundaryId(snapshot.projectId, pkg.name),
          name: pkg.name,
          moduleIds: Object.freeze(moduleList.map((m) => m.moduleId)),
          rationale: `Package "${pkg.name}" forms a natural boundary`,
          signalIds: Object.freeze([]),
          confidence: 0.7,
        }));
      }
    }

    return Object.freeze(boundaries);
  };

  const assessDependencyRisks = async (snapshot: RepositorySnapshot): Promise<readonly DependencyRisk[]> => {
    const risks: DependencyRisk[] = [];

    for (const pkg of snapshot.packages) {
      if (pkg.type === 'external') {
        risks.push(Object.freeze({
          riskId: deterministicRiskId(snapshot.projectId, pkg.name),
          dependencyName: pkg.name,
          type: 'unstable' as const,
          severity: 'low' as const,
          description: `External dependency "${pkg.name}@${pkg.version}"`,
          recommendation: 'Monitor for updates and security advisories',
        }));
      }
    }

    return Object.freeze(risks);
  };

  const generateEvidence = async (snapshot: RepositorySnapshot): Promise<readonly ArchitectureSignal[]> => {
    const signals: ArchitectureSignal[] = [];
    let signalIndex = 0;

    for (const mod of snapshot.modules) {
      signalIndex++;

      const evidence: RepositoryEvidence[] = [];
      if (mod.exports.length > 0) {
        evidence.push(Object.freeze({
          evidenceId: `evidence.${mod.moduleId}.exports`,
          source: 'module_analysis',
          description: `Module exports ${mod.exports.length} public APIs`,
          filePath: mod.path,
        }));
      }

      signals.push(Object.freeze({
        signalId: deterministicSignalId(snapshot.projectId, mod.moduleId, 'module_responsibility', signalIndex),
        moduleId: mod.moduleId,
        type: 'module_responsibility' as const,
        description: `Module "${mod.name}" has clear responsibility with ${mod.exports.length} exports`,
        confidence: 0.8,
        evidence: Object.freeze(evidence),
      }));
    }

    return Object.freeze(signals);
  };

  return Object.freeze({
    analyzeRepository,
    getSnapshot,
    listSnapshots,
    detectArchitectureSmells,
    detectModuleBoundaries,
    assessDependencyRisks,
    generateEvidence,
  }) satisfies RepositoryAnalysisService;
};
