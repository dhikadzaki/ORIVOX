import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { ArchitectureArtifact, ArchitectureArtifactId, ArchitectureProjectId, ArtifactType, ArtifactStatus } from '../../core/architecture-intelligence/models.js';
import { ARCHITECTURE_INTELLIGENCE_SCHEMA_VERSION, createArchitectureMetadata } from '../../core/architecture-intelligence/models.js';
import type { ArchitectureArtifactRepository, CreateArchitectureArtifactInput, UpdateArchitectureArtifactInput } from '../../application/ports/architecture-artifact-repository.js';

const ARTIFACTS_DIR = '.orivox/architecture/artifacts';

export const createFileArchitectureArtifactRepository = (basePath: string): ArchitectureArtifactRepository => {
  const artifactsDir = path.join(basePath, ARTIFACTS_DIR);

  const ensureDir = async (): Promise<void> => {
    await fs.mkdir(artifactsDir, { recursive: true });
  };

  const artifactPath = (artifactId: ArchitectureArtifactId): string =>
    path.join(artifactsDir, `${artifactId}.json`);

  const exists = async (artifactId: ArchitectureArtifactId): Promise<boolean> => {
    try {
      await fs.access(artifactPath(artifactId));
      return true;
    } catch {
      return false;
    }
  };

  const load = async (artifactId: ArchitectureArtifactId): Promise<ArchitectureArtifact | null> => {
    try {
      const data = await fs.readFile(artifactPath(artifactId), 'utf-8');
      return JSON.parse(data) as ArchitectureArtifact;
    } catch {
      return null;
    }
  };

  const save = async (artifact: ArchitectureArtifact): Promise<void> => {
    await ensureDir();
    await fs.writeFile(artifactPath(artifact.artifactId), JSON.stringify(artifact, null, 2), 'utf-8');
  };

  const create = async (input: CreateArchitectureArtifactInput, timestamp: string): Promise<ArchitectureArtifact> => {
    const artifact: ArchitectureArtifact = Object.freeze({
      schemaVersion: ARCHITECTURE_INTELLIGENCE_SCHEMA_VERSION,
      artifactId: input.artifactId,
      projectId: input.projectId,
      type: input.type,
      status: 'draft',
      version: 1,
      name: input.name,
      description: input.description,
      provenance: input.provenance,
      payload: input.payload ? createArchitectureMetadata(input.payload) : createArchitectureMetadata(),
      tags: input.tags ? Object.freeze([...input.tags]) : Object.freeze([]),
      parentArtifactId: input.parentArtifactId,
      supersedesArtifactId: input.supersedesArtifactId,
      createdAt: timestamp,
      updatedAt: timestamp,
      metadata: input.metadata ? createArchitectureMetadata(input.metadata) : createArchitectureMetadata(),
    });
    await save(artifact);
    return artifact;
  };

  const update = async (artifactId: ArchitectureArtifactId, input: UpdateArchitectureArtifactInput, timestamp: string): Promise<ArchitectureArtifact | null> => {
    const existing = await load(artifactId);
    if (!existing) return null;

    const updated: ArchitectureArtifact = Object.freeze({
      ...existing,
      name: input.name ?? existing.name,
      description: input.description ?? existing.description,
      status: input.status ?? existing.status,
      version: existing.version + 1,
      payload: input.payload ? createArchitectureMetadata({ ...existing.payload, ...input.payload }) : existing.payload,
      tags: input.tags ? Object.freeze([...input.tags]) : existing.tags,
      provenance: input.provenance ?? existing.provenance,
      supersededByArtifactId: input.supersededByArtifactId ?? existing.supersededByArtifactId,
      updatedAt: timestamp,
      metadata: input.metadata ? createArchitectureMetadata({ ...existing.metadata, ...input.metadata }) : existing.metadata,
    });

    await save(updated);
    return updated;
  };

  const listByProject = async (projectId: ArchitectureProjectId, type?: ArtifactType, status?: ArtifactStatus): Promise<readonly ArchitectureArtifact[]> => {
    await ensureDir();
    const artifacts: ArchitectureArtifact[] = [];
    try {
      const files = await fs.readdir(artifactsDir);
      for (const file of files) {
        if (!file.endsWith('.json')) continue;
        try {
          const data = await fs.readFile(path.join(artifactsDir, file), 'utf-8');
          const artifact = JSON.parse(data) as ArchitectureArtifact;
          if (artifact.projectId !== projectId) continue;
          if (type && artifact.type !== type) continue;
          if (status && artifact.status !== status) continue;
          artifacts.push(artifact);
        } catch {
          continue;
        }
      }
    } catch {
      return Object.freeze([]);
    }
    return Object.freeze(artifacts);
  };

  const listByType = async (type: ArtifactType, projectId?: ArchitectureProjectId): Promise<readonly ArchitectureArtifact[]> => {
    await ensureDir();
    const artifacts: ArchitectureArtifact[] = [];
    try {
      const files = await fs.readdir(artifactsDir);
      for (const file of files) {
        if (!file.endsWith('.json')) continue;
        try {
          const data = await fs.readFile(path.join(artifactsDir, file), 'utf-8');
          const artifact = JSON.parse(data) as ArchitectureArtifact;
          if (artifact.type !== type) continue;
          if (projectId && artifact.projectId !== projectId) continue;
          artifacts.push(artifact);
        } catch {
          continue;
        }
      }
    } catch {
      return Object.freeze([]);
    }
    return Object.freeze(artifacts);
  };

  const delete_ = async (artifactId: ArchitectureArtifactId): Promise<boolean> => {
    try {
      await fs.unlink(artifactPath(artifactId));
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
    listByProject,
    listByType,
    delete: delete_,
  }) satisfies ArchitectureArtifactRepository;
};
