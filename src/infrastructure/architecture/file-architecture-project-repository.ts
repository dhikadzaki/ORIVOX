import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { ArchitectureProject, ArchitectureProjectId, ArchitectureProjectStatus } from '../../core/architecture-intelligence/models.js';
import { ARCHITECTURE_INTELLIGENCE_SCHEMA_VERSION, createArchitectureMetadata } from '../../core/architecture-intelligence/models.js';
import type { ArchitectureProjectRepository, CreateArchitectureProjectInput, UpdateArchitectureProjectInput } from '../../application/ports/architecture-project-repository.js';

const PROJECTS_DIR = '.orivox/architecture/projects';

export const createFileArchitectureProjectRepository = (basePath: string): ArchitectureProjectRepository => {
  const projectsDir = path.join(basePath, PROJECTS_DIR);

  const ensureDir = async (): Promise<void> => {
    await fs.mkdir(projectsDir, { recursive: true });
  };

  const projectPath = (projectId: ArchitectureProjectId): string =>
    path.join(projectsDir, `${projectId}.json`);

  const exists = async (projectId: ArchitectureProjectId): Promise<boolean> => {
    try {
      await fs.access(projectPath(projectId));
      return true;
    } catch {
      return false;
    }
  };

  const load = async (projectId: ArchitectureProjectId): Promise<ArchitectureProject | null> => {
    try {
      const data = await fs.readFile(projectPath(projectId), 'utf-8');
      return JSON.parse(data) as ArchitectureProject;
    } catch {
      return null;
    }
  };

  const save = async (project: ArchitectureProject): Promise<void> => {
    await ensureDir();
    await fs.writeFile(projectPath(project.projectId), JSON.stringify(project, null, 2), 'utf-8');
  };

  const create = async (input: CreateArchitectureProjectInput, timestamp: string): Promise<ArchitectureProject> => {
    const project: ArchitectureProject = Object.freeze({
      schemaVersion: ARCHITECTURE_INTELLIGENCE_SCHEMA_VERSION,
      projectId: input.projectId,
      name: input.name,
      description: input.description,
      status: 'draft',
      version: 1,
      tags: input.tags ? Object.freeze([...input.tags]) : Object.freeze([]),
      createdAt: timestamp,
      updatedAt: timestamp,
      metadata: input.metadata ? createArchitectureMetadata(input.metadata) : createArchitectureMetadata(),
    });
    await save(project);
    return project;
  };

  const update = async (projectId: ArchitectureProjectId, input: UpdateArchitectureProjectInput, timestamp: string): Promise<ArchitectureProject | null> => {
    const existing = await load(projectId);
    if (!existing) return null;

    const updated: ArchitectureProject = Object.freeze({
      ...existing,
      name: input.name ?? existing.name,
      description: input.description ?? existing.description,
      status: input.status ?? existing.status,
      version: existing.version + 1,
      tags: input.tags ? Object.freeze([...input.tags]) : existing.tags,
      completedAt: input.completedAt ?? existing.completedAt,
      updatedAt: timestamp,
      metadata: input.metadata ? createArchitectureMetadata({ ...existing.metadata, ...input.metadata }) : existing.metadata,
    });

    await save(updated);
    return updated;
  };

  const list = async (status?: ArchitectureProjectStatus): Promise<readonly ArchitectureProject[]> => {
    await ensureDir();
    const projects: ArchitectureProject[] = [];
    try {
      const files = await fs.readdir(projectsDir);
      for (const file of files) {
        if (!file.endsWith('.json')) continue;
        try {
          const data = await fs.readFile(path.join(projectsDir, file), 'utf-8');
          const project = JSON.parse(data) as ArchitectureProject;
          if (!status || project.status === status) {
            projects.push(project);
          }
        } catch {
          continue;
        }
      }
    } catch {
      return Object.freeze([]);
    }
    return Object.freeze(projects);
  };

  const delete_ = async (projectId: ArchitectureProjectId): Promise<boolean> => {
    try {
      await fs.unlink(projectPath(projectId));
      return true;
    } catch {
      return false;
    }
  };

  return Object.freeze({
    exists,
    load,
    save,
    create,
    update,
    list,
    delete: delete_,
  }) satisfies ArchitectureProjectRepository;
};
