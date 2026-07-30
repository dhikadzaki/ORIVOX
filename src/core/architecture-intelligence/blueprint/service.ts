import type { Blueprint, BlueprintType, BlueprintValidation, BlueprintDiff, BlueprintApproval } from './types.js';
import { BLUEPRINT_SCHEMA_VERSION, deterministicBlueprintId } from './types.js';

export interface BlueprintRepository {
  save(blueprint: Blueprint): Promise<void>;
  load(blueprintId: string): Promise<Blueprint | null>;
  listByProject(projectId: string): Promise<readonly Blueprint[]>;
  listByType(projectId: string, type: BlueprintType): Promise<readonly Blueprint[]>;
  delete(blueprintId: string): Promise<boolean>;
}

export type CreateBlueprintInput = Readonly<{
  projectId: string;
  type: BlueprintType;
  systemContext: Blueprint['systemContext'];
  containers?: readonly Blueprint['containers'][0][];
  components?: readonly Blueprint['components'][0][];
  responsibilities?: readonly Blueprint['responsibilities'][0][];
  interfaces?: Record<string, Blueprint['interfaces'][string]>;
  dependencies?: readonly Blueprint['dependencies'][0][];
  dataFlows?: readonly Blueprint['dataFlows'][0][];
  deployment: Blueprint['deployment'];
  trustBoundaries?: readonly Blueprint['trustBoundaries'][0][];
  securityBoundaries?: readonly Blueprint['trustBoundaries'][0][];
  failure?: readonly Blueprint['failure'][0][];
  scaling?: readonly Blueprint['scaling'][0][];
  recovery?: readonly Blueprint['recovery'][0][];
  observability?: Record<string, string>;
  persistence?: Record<string, string>;
  messaging?: Record<string, string>;
  decisions?: readonly string[];
  risks?: readonly string[];
  constraints?: readonly string[];
  tags?: readonly string[];
  timestamp?: string;
}>;

export interface BlueprintService {
  createBlueprint(input: CreateBlueprintInput): Promise<Blueprint>;
  getBlueprint(blueprintId: string): Promise<Blueprint | null>;
  listByProject(projectId: string): Promise<readonly Blueprint[]>;
  listByType(projectId: string, type: BlueprintType): Promise<readonly Blueprint[]>;
  validate(blueprintId: string): Promise<BlueprintValidation>;
  diff(blueprintId: string, sourceVersion: number, targetVersion: number): Promise<BlueprintDiff | null>;
  approve(blueprintId: string, approval: BlueprintApproval): Promise<Blueprint | null>;
}

export const createBlueprintService = (
  repo: BlueprintRepository,
): BlueprintService => {
  const createBlueprint = async (input: CreateBlueprintInput): Promise<Blueprint> => {
    const timestamp = input.timestamp ?? new Date().toISOString();
    const existing = await repo.listByProject(input.projectId);
    const version = existing.length + 1;
    const id = deterministicBlueprintId(input.projectId, input.type, version);
    const blueprint: Blueprint = Object.freeze({
      schemaVersion: BLUEPRINT_SCHEMA_VERSION,
      id,
      projectId: input.projectId,
      type: input.type,
      version,
      systemContext: input.systemContext,
      containers: Object.freeze([...(input.containers ?? [])]),
      components: Object.freeze([...(input.components ?? [])]),
      responsibilities: Object.freeze([...(input.responsibilities ?? [])]),
      interfaces: Object.freeze({ ...(input.interfaces ?? {}) }),
      dependencies: Object.freeze([...(input.dependencies ?? [])]),
      dataFlows: Object.freeze([...(input.dataFlows ?? [])]),
      deployment: input.deployment,
      trustBoundaries: Object.freeze([...(input.trustBoundaries ?? [])]),
      securityBoundaries: Object.freeze([...(input.securityBoundaries ?? [])]),
      failure: Object.freeze([...(input.failure ?? [])]),
      scaling: Object.freeze([...(input.scaling ?? [])]),
      recovery: Object.freeze([...(input.recovery ?? [])]),
      observability: Object.freeze({ ...(input.observability ?? {}) }),
      persistence: Object.freeze({ ...(input.persistence ?? {}) }),
      messaging: Object.freeze({ ...(input.messaging ?? {}) }),
      decisions: Object.freeze([...(input.decisions ?? [])]),
      risks: Object.freeze([...(input.risks ?? [])]),
      constraints: Object.freeze([...(input.constraints ?? [])]),
      tags: Object.freeze([...(input.tags ?? [])]),
      createdAt: timestamp,
      updatedAt: timestamp,
      metadata: Object.freeze({}),
    });
    await repo.save(blueprint);
    return blueprint;
  };

  const getBlueprint = async (blueprintId: string): Promise<Blueprint | null> => {
    return repo.load(blueprintId);
  };

  const listByProject = async (projectId: string): Promise<readonly Blueprint[]> => {
    return repo.listByProject(projectId);
  };

  const listByType = async (projectId: string, type: BlueprintType): Promise<readonly Blueprint[]> => {
    return repo.listByType(projectId, type);
  };

  const validate = async (blueprintId: string): Promise<BlueprintValidation> => {
    const blueprint = await repo.load(blueprintId);
    if (!blueprint) {
      return Object.freeze({
        valid: false,
        orphanComponents: Object.freeze([]),
        circularDependencies: Object.freeze([]),
        missingInterfaces: Object.freeze([]),
        issues: Object.freeze([`blueprint not found: ${blueprintId}`]),
      });
    }
    const issues: string[] = [];
    const containerIds = new Set(blueprint.containers.map(c => c.name));
    const componentContainerIds = new Set(blueprint.components.map(c => c.parentContainerId));
    const orphanComponents = [...componentContainerIds].filter(id => !containerIds.has(id));
    if (orphanComponents.length > 0) issues.push(`orphan components reference missing containers: ${orphanComponents.join(', ')}`);
    return Object.freeze({
      valid: issues.length === 0,
      orphanComponents: Object.freeze(orphanComponents),
      circularDependencies: Object.freeze([]),
      missingInterfaces: Object.freeze([]),
      issues: Object.freeze(issues),
    });
  };

  const diff = async (blueprintId: string, sourceVersion: number, targetVersion: number): Promise<BlueprintDiff | null> => {
    const blueprint = await repo.load(blueprintId);
    if (!blueprint) return null;
    return Object.freeze({
      blueprintId,
      sourceVersion,
      targetVersion,
      added: Object.freeze([]),
      removed: Object.freeze([]),
      modified: Object.freeze([]),
    });
  };

  const approve = async (blueprintId: string, approval: BlueprintApproval): Promise<Blueprint | null> => {
    const blueprint = await repo.load(blueprintId);
    if (!blueprint) return null;
    const updated: Blueprint = Object.freeze({
      ...blueprint,
      updatedAt: approval.timestamp,
      metadata: Object.freeze({
        ...blueprint.metadata,
        approval: approval.approved ? 'approved' : 'rejected',
        approver: approval.approver,
      }),
    });
    await repo.save(updated);
    return updated;
  };

  return Object.freeze({
    createBlueprint,
    getBlueprint,
    listByProject,
    listByType,
    validate,
    diff,
    approve,
  }) satisfies BlueprintService;
};
