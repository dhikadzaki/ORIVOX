import type {
  ArchitectureArtifact,
  ArchitectureArtifactId,
  ArchitectureProjectId,
  ArchitectureMetadata,
  ArtifactType,
  ArtifactStatus,
  ProvenanceRecord,
} from '../../core/architecture-intelligence/models.js';

export type CreateArchitectureArtifactInput = Readonly<{
  artifactId: ArchitectureArtifactId;
  projectId: ArchitectureProjectId;
  type: ArtifactType;
  name: string;
  description: string;
  provenance: ProvenanceRecord;
  payload: ArchitectureMetadata;
  tags?: readonly string[];
  parentArtifactId?: ArchitectureArtifactId;
  supersedesArtifactId?: ArchitectureArtifactId;
  metadata?: ArchitectureMetadata;
}>;

export type UpdateArchitectureArtifactInput = Readonly<{
  name?: string;
  description?: string;
  status?: ArtifactStatus;
  payload?: ArchitectureMetadata;
  tags?: readonly string[];
  provenance?: ProvenanceRecord;
  supersededByArtifactId?: ArchitectureArtifactId;
  metadata?: ArchitectureMetadata;
}>;

export interface ArchitectureArtifactRepository {
  exists(artifactId: ArchitectureArtifactId): Promise<boolean>;
  load(artifactId: ArchitectureArtifactId): Promise<ArchitectureArtifact | null>;
  save(artifact: ArchitectureArtifact): Promise<void>;
  create(input: CreateArchitectureArtifactInput, timestamp: string): Promise<ArchitectureArtifact>;
  update(artifactId: ArchitectureArtifactId, input: UpdateArchitectureArtifactInput, timestamp: string): Promise<ArchitectureArtifact | null>;
  listByProject(projectId: ArchitectureProjectId, type?: ArtifactType, status?: ArtifactStatus): Promise<readonly ArchitectureArtifact[]>;
  listByType(type: ArtifactType, projectId?: ArchitectureProjectId): Promise<readonly ArchitectureArtifact[]>;
  delete(artifactId: ArchitectureArtifactId): Promise<boolean>;
}
