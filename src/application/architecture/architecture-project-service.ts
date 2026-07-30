import type { ArchitectureProject, ArchitectureProjectId, ArchitectureProjectStatus, ArchitectureMetadata } from '../../core/architecture-intelligence/models.js';
import { isArchitectureProjectStatus, deterministicArchitectureProjectId, createArchitectureMetadata } from '../../core/architecture-intelligence/models.js';
import { createArchitectureIntelligenceError, createArchitectureIntelligenceResult } from '../../core/architecture-intelligence/errors.js';
import type { ArchitectureIntelligenceResult, ArchitectureIntelligenceError, ArchitectureIntelligenceWarning } from '../../core/architecture-intelligence/errors.js';
import type { ArchitectureProjectRepository, CreateArchitectureProjectInput } from '../ports/architecture-project-repository.js';

export type CreateProjectOptions = Readonly<{
  name: string;
  description: string;
  tags?: readonly string[];
  metadata?: ArchitectureMetadata;
  timestamp?: string;
}>;

export interface ArchitectureProjectService {
  createProject(options: CreateProjectOptions): Promise<ArchitectureIntelligenceResult<ArchitectureProject>>;
  getProject(projectId: ArchitectureProjectId): Promise<ArchitectureIntelligenceResult<ArchitectureProject>>;
  listProjects(status?: ArchitectureProjectStatus): Promise<ArchitectureIntelligenceResult<ArchitectureProject>>;
  updateProjectStatus(projectId: ArchitectureProjectId, status: ArchitectureProjectStatus): Promise<ArchitectureIntelligenceResult<ArchitectureProject>>;
  completeProject(projectId: ArchitectureProjectId): Promise<ArchitectureIntelligenceResult<ArchitectureProject>>;
  deleteProject(projectId: ArchitectureProjectId): Promise<ArchitectureIntelligenceResult<boolean>>;
}

export const createArchitectureProjectService = (
  repository: ArchitectureProjectRepository,
): ArchitectureProjectService => {
  const createProject = async (options: CreateProjectOptions): Promise<ArchitectureIntelligenceResult<ArchitectureProject>> => {
    const warnings: ArchitectureIntelligenceWarning[] = [];
    const errors: ArchitectureIntelligenceError[] = [];
    const timestamp = options.timestamp ?? new Date().toISOString();

    if (!options.name || options.name.trim().length === 0) {
      errors.push(createArchitectureIntelligenceError(
        'REQUIREMENT_INVALID',
        'Project name is required',
        Object.freeze({ field: 'name' }),
      ));
      return createArchitectureIntelligenceResult<ArchitectureProject>(false, { errors: Object.freeze(errors) });
    }

    const projectId = deterministicArchitectureProjectId(options.name);

    const existing = await repository.exists(projectId);
    if (existing) {
      errors.push(createArchitectureIntelligenceError(
        'ARCHITECTURE_PROJECT_NOT_FOUND',
        `Project "${options.name}" already exists`,
        Object.freeze({ projectId }),
      ));
      return createArchitectureIntelligenceResult<ArchitectureProject>(false, { errors: Object.freeze(errors) });
    }

    const input: CreateArchitectureProjectInput = {
      projectId,
      name: options.name.trim(),
      description: options.description.trim(),
      tags: options.tags,
      metadata: options.metadata ? createArchitectureMetadata(options.metadata) : undefined,
    };

    const project = await repository.create(input, timestamp);

    return createArchitectureIntelligenceResult(true, {
      value: project,
      warnings: Object.freeze(warnings),
      metadata: Object.freeze({ projectId }),
    });
  };

  const getProject = async (projectId: ArchitectureProjectId): Promise<ArchitectureIntelligenceResult<ArchitectureProject>> => {
    const project = await repository.load(projectId);
    if (!project) {
      return createArchitectureIntelligenceResult(false, {
        errors: Object.freeze([
          createArchitectureIntelligenceError('ARCHITECTURE_PROJECT_NOT_FOUND', `Project not found: ${projectId}`),
        ]),
      });
    }
    return createArchitectureIntelligenceResult(true, { value: project });
  };

  const listProjects = async (status?: ArchitectureProjectStatus): Promise<ArchitectureIntelligenceResult<ArchitectureProject>> => {
    const projects = await repository.list(status);
    return createArchitectureIntelligenceResult(true, { values: Object.freeze([...projects]) });
  };

  const updateProjectStatus = async (projectId: ArchitectureProjectId, status: ArchitectureProjectStatus): Promise<ArchitectureIntelligenceResult<ArchitectureProject>> => {
    if (!isArchitectureProjectStatus(status)) {
      return createArchitectureIntelligenceResult(false, {
        errors: Object.freeze([
          createArchitectureIntelligenceError('REQUIREMENT_INVALID', `Invalid project status: ${String(status)}`),
        ]),
      });
    }

    const project = await repository.update(projectId, { status }, new Date().toISOString());
    if (!project) {
      return createArchitectureIntelligenceResult(false, {
        errors: Object.freeze([
          createArchitectureIntelligenceError('ARCHITECTURE_PROJECT_NOT_FOUND', `Project not found: ${projectId}`),
        ]),
      });
    }
    return createArchitectureIntelligenceResult(true, { value: project });
  };

  const completeProject = async (projectId: ArchitectureProjectId): Promise<ArchitectureIntelligenceResult<ArchitectureProject>> => {
    const timestamp = new Date().toISOString();
    const project = await repository.update(projectId, { status: 'completed', completedAt: timestamp }, timestamp);
    if (!project) {
      return createArchitectureIntelligenceResult(false, {
        errors: Object.freeze([
          createArchitectureIntelligenceError('ARCHITECTURE_PROJECT_NOT_FOUND', `Project not found: ${projectId}`),
        ]),
      });
    }
    return createArchitectureIntelligenceResult(true, { value: project });
  };

  const deleteProject = async (projectId: ArchitectureProjectId): Promise<ArchitectureIntelligenceResult<boolean>> => {
    const deleted = await repository.delete(projectId);
    if (!deleted) {
      return createArchitectureIntelligenceResult(false, {
        errors: Object.freeze([
          createArchitectureIntelligenceError('ARCHITECTURE_PROJECT_NOT_FOUND', `Project not found: ${projectId}`),
        ]),
      });
    }
    return createArchitectureIntelligenceResult(true, { value: true });
  };

  return {
    createProject: Object.freeze(createProject),
    getProject: Object.freeze(getProject),
    listProjects: Object.freeze(listProjects),
    updateProjectStatus: Object.freeze(updateProjectStatus),
    completeProject: Object.freeze(completeProject),
    deleteProject: Object.freeze(deleteProject),
  } satisfies ArchitectureProjectService;
};
