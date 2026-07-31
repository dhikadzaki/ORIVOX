import type { ArchitectureProject, ArchitectureProjectId, ArchitectureProjectStatus, ArchitectureMetadata } from '../../core/architecture-intelligence/models.js';

export type CreateArchitectureProjectInput = Readonly<{
  projectId: ArchitectureProjectId;
  name: string;
  description: string;
  tags?: readonly string[];
  metadata?: ArchitectureMetadata;
}>;

export type UpdateArchitectureProjectInput = Readonly<{
  name?: string;
  description?: string;
  status?: ArchitectureProjectStatus;
  tags?: readonly string[];
  metadata?: ArchitectureMetadata;
  completedAt?: string;
}>;

export interface ArchitectureProjectRepository {
  exists(projectId: ArchitectureProjectId): Promise<boolean>;
  load(projectId: ArchitectureProjectId): Promise<ArchitectureProject | null>;
  save(project: ArchitectureProject): Promise<void>;
  create(input: CreateArchitectureProjectInput, timestamp: string): Promise<ArchitectureProject>;
  update(projectId: ArchitectureProjectId, input: UpdateArchitectureProjectInput, timestamp: string): Promise<ArchitectureProject | null>;
  list(status?: ArchitectureProjectStatus): Promise<readonly ArchitectureProject[]>;
  delete(projectId: ArchitectureProjectId): Promise<boolean>;
}
