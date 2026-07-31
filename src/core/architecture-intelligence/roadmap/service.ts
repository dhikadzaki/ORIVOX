import type {
  ImplementationInitiative, Epic, Feature, Task, Roadmap,
  AcceptanceCriterion, EstimateRange, RoadmapPriority, TaskCategory,
} from './types.js';
import {
  ROADMAP_SCHEMA_VERSION, deterministicInitiativeId, deterministicEpicId,
  deterministicFeatureId, deterministicTaskId, deterministicRoadmapId,
} from './types.js';

export interface RoadmapRepository {
  existsInitiative(initiativeId: string): Promise<boolean>;
  loadInitiative(initiativeId: string): Promise<ImplementationInitiative | null>;
  saveInitiative(initiative: ImplementationInitiative): Promise<void>;
  listInitiativesByProject(projectId: string): Promise<readonly ImplementationInitiative[]>;
  deleteInitiative(initiativeId: string): Promise<boolean>;

  existsEpic(epicId: string): Promise<boolean>;
  loadEpic(epicId: string): Promise<Epic | null>;
  saveEpic(epic: Epic): Promise<void>;
  listEpicsByInitiative(initiativeId: string): Promise<readonly Epic[]>;
  deleteEpic(epicId: string): Promise<boolean>;

  existsFeature(featureId: string): Promise<boolean>;
  loadFeature(featureId: string): Promise<Feature | null>;
  saveFeature(feature: Feature): Promise<void>;
  listFeaturesByEpic(epicId: string): Promise<readonly Feature[]>;
  deleteFeature(featureId: string): Promise<boolean>;

  existsTask(taskId: string): Promise<boolean>;
  loadTask(taskId: string): Promise<Task | null>;
  saveTask(task: Task): Promise<void>;
  listTasksByFeature(featureId: string): Promise<readonly Task[]>;
  deleteTask(taskId: string): Promise<boolean>;

  loadRoadmap(roadmapId: string): Promise<Roadmap | null>;
  saveRoadmap(roadmap: Roadmap): Promise<void>;
}

export type CreateInitiativeInput = Readonly<{
  projectId: string;
  name: string;
  description: string;
  priority?: RoadmapPriority;
  tags?: readonly string[];
  timestamp?: string;
}>;

export type CreateEpicInput = Readonly<{
  projectId: string;
  initiativeId: string;
  name: string;
  description: string;
  priority?: RoadmapPriority;
  acceptanceCriteria?: readonly AcceptanceCriterion[];
  estimateRange?: EstimateRange;
  timestamp?: string;
}>;

export type CreateFeatureInput = Readonly<{
  projectId: string;
  epicId: string;
  name: string;
  description: string;
  priority?: RoadmapPriority;
  acceptanceCriteria?: readonly AcceptanceCriterion[];
  timestamp?: string;
}>;

export type CreateTaskInput = Readonly<{
  projectId: string;
  featureId: string;
  name: string;
  description: string;
  category: TaskCategory;
  priority?: RoadmapPriority;
  estimateRange?: EstimateRange;
  owner?: string;
  timestamp?: string;
}>;

export interface RoadmapService {
  createInitiative(input: CreateInitiativeInput): Promise<ImplementationInitiative>;
  createEpic(input: CreateEpicInput): Promise<Epic>;
  createFeature(input: CreateFeatureInput): Promise<Feature>;
  createTask(input: CreateTaskInput): Promise<Task>;
  getInitiative(initiativeId: string): Promise<ImplementationInitiative | null>;
  listInitiatives(projectId: string): Promise<readonly ImplementationInitiative[]>;
  getRoadmap(roadmapId: string): Promise<Roadmap | null>;
  buildRoadmap(projectId: string): Promise<Roadmap>;
  validateRoadmap(roadmap: Roadmap): Promise<RoadmapValidation>;
  sequenceWork(projectId: string): Promise<Sequencing>;
}

import type { RoadmapValidation, MissingWorkDetector, Sequencing, CriticalPath, ParallelizableTasks } from './types.js';

export const createRoadmapService = (
  repo: RoadmapRepository,
): RoadmapService => {
  const createInitiative = async (input: CreateInitiativeInput): Promise<ImplementationInitiative> => {
    const timestamp = input.timestamp ?? new Date().toISOString();
    const initiativeId = deterministicInitiativeId(input.projectId, input.name);

    const initiative: ImplementationInitiative = Object.freeze({
      schemaVersion: ROADMAP_SCHEMA_VERSION,
      initiativeId,
      projectId: input.projectId,
      name: input.name.trim(),
      description: input.description.trim(),
      epics: Object.freeze([]),
      status: 'draft',
      priority: input.priority ?? 'medium',
      dependencies: Object.freeze([]),
      risks: Object.freeze([]),
      capabilities: Object.freeze([]),
      tags: input.tags ? Object.freeze([...input.tags]) : Object.freeze([]),
      version: 1,
      createdAt: timestamp,
      updatedAt: timestamp,
      metadata: Object.freeze({}),
    });

    await repo.saveInitiative(initiative);
    return initiative;
  };

  const createEpic = async (input: CreateEpicInput): Promise<Epic> => {
    const timestamp = input.timestamp ?? new Date().toISOString();
    const epicId = deterministicEpicId(input.projectId, input.initiativeId, input.name);

    const epic: Epic = Object.freeze({
      schemaVersion: ROADMAP_SCHEMA_VERSION,
      epicId,
      projectId: input.projectId,
      initiativeId: input.initiativeId,
      name: input.name.trim(),
      description: input.description.trim(),
      features: Object.freeze([]),
      acceptanceCriteria: input.acceptanceCriteria ? Object.freeze([...input.acceptanceCriteria]) : Object.freeze([]),
      status: 'draft',
      priority: input.priority ?? 'medium',
      dependencies: Object.freeze([]),
      risks: Object.freeze([]),
      estimateRange: input.estimateRange ?? Object.freeze({ optimistic: 0, mostLikely: 0, pessimistic: 0, unit: 'days' }),
      version: 1,
      createdAt: timestamp,
      updatedAt: timestamp,
      metadata: Object.freeze({}),
    });

    await repo.saveEpic(epic);
    return epic;
  };

  const createFeature = async (input: CreateFeatureInput): Promise<Feature> => {
    const timestamp = input.timestamp ?? new Date().toISOString();
    const featureId = deterministicFeatureId(input.projectId, input.epicId, input.name);

    const feature: Feature = Object.freeze({
      schemaVersion: ROADMAP_SCHEMA_VERSION,
      featureId,
      projectId: input.projectId,
      epicId: input.epicId,
      name: input.name.trim(),
      description: input.description.trim(),
      tasks: Object.freeze([]),
      acceptanceCriteria: input.acceptanceCriteria ? Object.freeze([...input.acceptanceCriteria]) : Object.freeze([]),
      status: 'draft',
      priority: input.priority ?? 'medium',
      dependencies: Object.freeze([]),
      version: 1,
      createdAt: timestamp,
      updatedAt: timestamp,
      metadata: Object.freeze({}),
    });

    await repo.saveFeature(feature);
    return feature;
  };

  const createTask = async (input: CreateTaskInput): Promise<Task> => {
    const timestamp = input.timestamp ?? new Date().toISOString();
    const taskId = deterministicTaskId(input.projectId, input.featureId, input.name);

    const task: Task = Object.freeze({
      schemaVersion: ROADMAP_SCHEMA_VERSION,
      taskId,
      projectId: input.projectId,
      featureId: input.featureId,
      name: input.name.trim(),
      description: input.description.trim(),
      category: input.category,
      status: 'draft',
      priority: input.priority ?? 'medium',
      dependencies: Object.freeze([]),
      estimateRange: input.estimateRange ?? Object.freeze({ optimistic: 0, mostLikely: 0, pessimistic: 0, unit: 'hours' }),
      owner: input.owner,
      version: 1,
      createdAt: timestamp,
      updatedAt: timestamp,
      metadata: Object.freeze({}),
    });

    await repo.saveTask(task);
    return task;
  };

  const getInitiative = async (initiativeId: string): Promise<ImplementationInitiative | null> => {
    return repo.loadInitiative(initiativeId);
  };

  const listInitiatives = async (projectId: string): Promise<readonly ImplementationInitiative[]> => {
    return repo.listInitiativesByProject(projectId);
  };

  const getRoadmap = async (roadmapId: string): Promise<Roadmap | null> => {
    return repo.loadRoadmap(roadmapId);
  };

  const emptySequencing = (): Sequencing => Object.freeze({
    initiativeOrder: Object.freeze([]),
    criticalPath: Object.freeze({ path: Object.freeze([]), totalDuration: 'TBD', risks: Object.freeze([]), flexibilities: Object.freeze([]) }),
    parallelizable: Object.freeze({ groups: Object.freeze([]), sharedResources: Object.freeze([]), coordinationPoints: Object.freeze([]) }),
    blocked: Object.freeze([]),
    recommendations: Object.freeze([]),
  });

  const buildRoadmap = async (projectId: string): Promise<Roadmap> => {
    const initiatives = await repo.listInitiativesByProject(projectId);
    const roadmapId = deterministicRoadmapId(projectId, 'main');

    const partial: Roadmap = Object.freeze({
      schemaVersion: ROADMAP_SCHEMA_VERSION,
      roadmapId,
      projectId,
      name: 'Main Roadmap',
      description: 'Auto-generated roadmap',
      initiatives,
      milestones: Object.freeze([]),
      sequencing: emptySequencing(),
      traceability: Object.freeze([]),
      validation: Object.freeze({ validated: false, missingWork: Object.freeze([]), warnings: Object.freeze([]), errors: Object.freeze([]), coverageScore: 0, dependencyCycles: Object.freeze([]) }),
      version: 1,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      metadata: Object.freeze({}),
    });

    const validation = await validateRoadmap(partial);

    const roadmap: Roadmap = Object.freeze({
      ...partial,
      validation,
    });

    await repo.saveRoadmap(roadmap);
    return roadmap;
  };

  const validateRoadmap = async (roadmap: Roadmap): Promise<RoadmapValidation> => {
    const missingWork: MissingWorkDetector[] = [];
    const warnings: string[] = [];
    const errors: string[] = [];

    if (roadmap.initiatives.length === 0) {
      warnings.push('No initiatives defined in roadmap');
    }

    for (const initiative of roadmap.initiatives) {
      if (initiative.epics.length === 0) {
        missingWork.push(Object.freeze({
          type: 'missing_task',
          description: `Initiative "${initiative.name}" has no epics`,
          sourceRef: initiative.initiativeId,
          severity: 'medium',
          recommendation: 'Define at least one epic for this initiative',
        }));
      }
    }

    const coverageScore = roadmap.initiatives.length > 0 ? 100 : 0;

    return Object.freeze({
      validated: errors.length === 0,
      missingWork: Object.freeze(missingWork),
      warnings: Object.freeze(warnings),
      errors: Object.freeze(errors),
      coverageScore,
      dependencyCycles: Object.freeze([]),
    });
  };

  const sequenceWork = async (projectId: string): Promise<Sequencing> => {
    const initiatives = await repo.listInitiativesByProject(projectId);

    const initiativeOrder = initiatives.map((i) => i.initiativeId);

    const criticalPath: CriticalPath = Object.freeze({
      path: Object.freeze(initiativeOrder),
      totalDuration: 'TBD',
      risks: Object.freeze([]),
      flexibilities: Object.freeze([]),
    });

    const parallelizable: ParallelizableTasks = Object.freeze({
      groups: Object.freeze([]),
      sharedResources: Object.freeze([]),
      coordinationPoints: Object.freeze([]),
    });

    return Object.freeze({
      initiativeOrder: Object.freeze(initiativeOrder),
      criticalPath,
      parallelizable,
      blocked: Object.freeze([]),
      recommendations: Object.freeze([]),
    });
  };

  return Object.freeze({
    createInitiative,
    createEpic,
    createFeature,
    createTask,
    getInitiative,
    listInitiatives,
    getRoadmap,
    buildRoadmap,
    validateRoadmap,
    sequenceWork,
  }) satisfies RoadmapService;
};
