import fs from 'node:fs';
import path from 'node:path';
import type { EngineeringProject, EngineeringProjectId } from '../../core/engineering/models.js';
import type { EngineeringProjectRepository } from '../../core/engineering/repository-port.js';
import type { EngineeringResult } from '../../core/engineering/errors.js';
import { createEngineeringResult, createEngineeringErrorResult, createEngineeringError } from '../../core/engineering/errors.js';

const PROJECTS_DIR = '.orivox/engineering/projects';

export const createFileEngineeringProjectRepository = (basePath: string): EngineeringProjectRepository => {
  const projectsDir = path.join(basePath, PROJECTS_DIR);

  const ensureDir = (): void => {
    fs.mkdirSync(projectsDir, { recursive: true });
  };

  const projectPath = (projectId: EngineeringProjectId): string =>
    path.join(projectsDir, `${projectId}.json`);

  const findById = (projectId: EngineeringProjectId): EngineeringResult<EngineeringProject> => {
    try {
      const data = fs.readFileSync(projectPath(projectId), 'utf-8');
      return createEngineeringResult(JSON.parse(data) as EngineeringProject);
    } catch {
      return createEngineeringErrorResult(
        createEngineeringError('ENGINEERING_PROJECT_NOT_FOUND', `Project not found: ${projectId}`, undefined, 'FileEngineeringProjectRepository'),
      );
    }
  };

  const save = (project: EngineeringProject): EngineeringResult<EngineeringProject> => {
    try {
      ensureDir();
      fs.writeFileSync(projectPath(project.projectId), JSON.stringify(project, null, 2), 'utf-8');
      return createEngineeringResult(project);
    } catch (err) {
      return createEngineeringErrorResult(
        createEngineeringError('ENGINEERING_PROJECT_INVALID', `Failed to save project: ${(err as Error).message}`, undefined, 'FileEngineeringProjectRepository'),
      );
    }
  };

  const delete_ = (projectId: EngineeringProjectId): EngineeringResult<void> => {
    try {
      fs.unlinkSync(projectPath(projectId));
      return createEngineeringResult(undefined);
    } catch (err) {
      return createEngineeringErrorResult(
        createEngineeringError('ENGINEERING_PROJECT_NOT_FOUND', `Failed to delete project: ${(err as Error).message}`, undefined, 'FileEngineeringProjectRepository'),
      );
    }
  };

  const list = (): EngineeringResult<readonly EngineeringProject[]> => {
    try {
      ensureDir();
      const files = fs.readdirSync(projectsDir);
      const projects: EngineeringProject[] = files
        .filter(f => f.endsWith('.json'))
        .map(f => {
          try {
            const data = fs.readFileSync(path.join(projectsDir, f), 'utf-8');
            return JSON.parse(data) as EngineeringProject;
          } catch {
            return null;
          }
        })
        .filter((p): p is EngineeringProject => p !== null);
      return createEngineeringResult(Object.freeze(projects));
    } catch {
      return createEngineeringResult(Object.freeze([]));
    }
  };

  const findByName = (name: string): EngineeringResult<EngineeringProject | undefined> => {
    const all = list();
    if (!all.ok || !all.value) return createEngineeringResult(undefined);
    return createEngineeringResult(all.value.find(p => p.name === name));
  };

  return Object.freeze({
    findById,
    save,
    delete: delete_,
    list,
    findByName,
  });
};
