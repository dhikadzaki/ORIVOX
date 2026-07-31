export const ARCHITECTURE_INTELLIGENCE_SCHEMA_VERSION = '1.0';

export type ArchitectureProjectStatus =
  | 'draft'
  | 'active'
  | 'reviewing'
  | 'approved'
  | 'completed'
  | 'cancelled'
  | 'archived';

export const ARCHITECTURE_PROJECT_STATUSES = Object.freeze([
  'draft',
  'active',
  'reviewing',
  'approved',
  'completed',
  'cancelled',
  'archived',
] as const satisfies readonly ArchitectureProjectStatus[]);

export const isArchitectureProjectStatus = (value: unknown): value is ArchitectureProjectStatus =>
  typeof value === 'string' && ARCHITECTURE_PROJECT_STATUSES.includes(value as ArchitectureProjectStatus);

export type ArchitectureProjectId = string;
export type ArchitectureEngagementId = string;
export type ArchitectureArtifactId = string;

export type ArchitectureMetadataValue = string | number | boolean | null;
export type ArchitectureMetadata = Readonly<Record<string, ArchitectureMetadataValue>>;

export const createArchitectureMetadata = (metadata: ArchitectureMetadata = Object.freeze({})): ArchitectureMetadata =>
  Object.freeze({ ...metadata });

export const isArchitectureMetadata = (value: unknown): value is ArchitectureMetadata => {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  return Object.entries(value as Readonly<Record<string, unknown>>).every(([key, nested]) =>
    key.trim().length > 0 && (nested === null || typeof nested === 'string' || typeof nested === 'boolean' || (typeof nested === 'number' && Number.isFinite(nested)))
  );
};

export type ArchitectureProject = Readonly<{
  schemaVersion: typeof ARCHITECTURE_INTELLIGENCE_SCHEMA_VERSION;
  projectId: ArchitectureProjectId;
  name: string;
  description: string;
  status: ArchitectureProjectStatus;
  version: number;
  sessionId?: string;
  executionId?: string;
  tags: readonly string[];
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
  metadata: ArchitectureMetadata;
}>;

export type ArchitectureEngagement = Readonly<{
  schemaVersion: typeof ARCHITECTURE_INTELLIGENCE_SCHEMA_VERSION;
  engagementId: ArchitectureEngagementId;
  projectId: ArchitectureProjectId;
  phaseId: string;
  status: ArchitectureProjectStatus;
  version: number;
  sessionId?: string;
  executionId?: string;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
  metadata: ArchitectureMetadata;
}>;

export type ArtifactType =
  | 'requirement_collection'
  | 'stakeholder_model'
  | 'goal_model'
  | 'constraint_set'
  | 'assumption_set'
  | 'evidence_set'
  | 'quality_scenario'
  | 'domain_model'
  | 'context_map'
  | 'architecture_candidate'
  | 'tradeoff_analysis'
  | 'architecture_decision'
  | 'adr'
  | 'blueprint'
  | 'deployment_model'
  | 'security_model'
  | 'technology_matrix'
  | 'capacity_model'
  | 'cost_estimate'
  | 'data_architecture'
  | 'integration_contract'
  | 'migration_plan'
  | 'implementation_roadmap'
  | 'repository_analysis'
  | 'change_proposal'
  | 'review_report'
  | 'drift_report'
  | 'learning_candidate'
  | 'knowledge_update';

export const ARTIFACT_TYPES = Object.freeze([
  'requirement_collection',
  'stakeholder_model',
  'goal_model',
  'constraint_set',
  'assumption_set',
  'evidence_set',
  'quality_scenario',
  'domain_model',
  'context_map',
  'architecture_candidate',
  'tradeoff_analysis',
  'architecture_decision',
  'adr',
  'blueprint',
  'deployment_model',
  'security_model',
  'technology_matrix',
  'capacity_model',
  'cost_estimate',
  'data_architecture',
  'integration_contract',
  'migration_plan',
  'implementation_roadmap',
  'repository_analysis',
  'change_proposal',
  'review_report',
  'drift_report',
  'learning_candidate',
  'knowledge_update',
] as const satisfies readonly ArtifactType[]);

export const isArtifactType = (value: unknown): value is ArtifactType =>
  typeof value === 'string' && ARTIFACT_TYPES.includes(value as ArtifactType);

export type ArtifactStatus =
  | 'draft'
  | 'candidate'
  | 'validated'
  | 'approved'
  | 'rejected'
  | 'superseded'
  | 'archived';

export const ARTIFACT_STATUSES = Object.freeze([
  'draft',
  'candidate',
  'validated',
  'approved',
  'rejected',
  'superseded',
  'archived',
] as const satisfies readonly ArtifactStatus[]);

export const isArtifactStatus = (value: unknown): value is ArtifactStatus =>
  typeof value === 'string' && ARTIFACT_STATUSES.includes(value as ArtifactStatus);

export type ArtifactLifecycleEventType =
  | 'artifact.created'
  | 'artifact.updated'
  | 'artifact.status_changed'
  | 'artifact.superseded'
  | 'artifact.archived'
  | 'artifact.exported';

export type ProvenanceType =
  | 'USER_PROVIDED'
  | 'REPOSITORY_OBSERVED'
  | 'TOOL_OBSERVED'
  | 'KNOWLEDGE_DERIVED'
  | 'MODEL_INFERRED'
  | 'POLICY_DERIVED'
  | 'EXTERNALLY_VERIFIED';

export const PROVENANCE_TYPES = Object.freeze([
  'USER_PROVIDED',
  'REPOSITORY_OBSERVED',
  'TOOL_OBSERVED',
  'KNOWLEDGE_DERIVED',
  'MODEL_INFERRED',
  'POLICY_DERIVED',
  'EXTERNALLY_VERIFIED',
] as const satisfies readonly ProvenanceType[]);

export const isProvenanceType = (value: unknown): value is ProvenanceType =>
  typeof value === 'string' && PROVENANCE_TYPES.includes(value as ProvenanceType);

export type FactLabel = 'FACT' | 'ASSUMPTION' | 'INFERENCE' | 'RECOMMENDATION' | 'DECISION' | 'UNKNOWN';

export const FACT_LABELS = Object.freeze([
  'FACT',
  'ASSUMPTION',
  'INFERENCE',
  'RECOMMENDATION',
  'DECISION',
  'UNKNOWN',
] as const satisfies readonly FactLabel[]);

export const isFactLabel = (value: unknown): value is FactLabel =>
  typeof value === 'string' && FACT_LABELS.includes(value as FactLabel);

export type VerificationStatus = 'unverified' | 'verified' | 'disputed' | 'superseded';

export type EvidenceReference = Readonly<{
  id: string;
  sourceType: ProvenanceType;
  sourceId?: string;
  location?: string;
  extractedAt: string;
  confidence?: number;
  verificationStatus: VerificationStatus;
}>;

export type ProvenanceRecord = Readonly<{
  provenanceType: ProvenanceType;
  factLabel: FactLabel;
  evidence: readonly EvidenceReference[];
  confidence: number;
  timestamp: string;
}>;

export type ArchitectureArtifact = Readonly<{
  schemaVersion: typeof ARCHITECTURE_INTELLIGENCE_SCHEMA_VERSION;
  artifactId: ArchitectureArtifactId;
  projectId: ArchitectureProjectId;
  engagementId?: ArchitectureEngagementId;
  type: ArtifactType;
  status: ArtifactStatus;
  version: number;
  name: string;
  description: string;
  provenance: ProvenanceRecord;
  payload: ArchitectureMetadata;
  tags: readonly string[];
  parentArtifactId?: ArchitectureArtifactId;
  supersedesArtifactId?: ArchitectureArtifactId;
  supersededByArtifactId?: ArchitectureArtifactId;
  createdAt: string;
  updatedAt: string;
  metadata: ArchitectureMetadata;
}>;

export type ArchitectureArtifactSummary = Readonly<{
  artifactId: ArchitectureArtifactId;
  type: ArtifactType;
  status: ArtifactStatus;
  version: number;
  name: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  tags: readonly string[];
}>;

export const createEvidenceReference = (
  id: string,
  sourceType: ProvenanceType,
  options?: {
    sourceId?: string;
    location?: string;
    extractedAt?: string;
    confidence?: number;
    verificationStatus?: VerificationStatus;
  },
): EvidenceReference => Object.freeze({
  id,
  sourceType,
  sourceId: options?.sourceId,
  location: options?.location,
  extractedAt: options?.extractedAt ?? new Date().toISOString(),
  confidence: options?.confidence,
  verificationStatus: options?.verificationStatus ?? 'unverified',
});

export const createProvenanceRecord = (
  provenanceType: ProvenanceType,
  factLabel: FactLabel,
  options?: {
    evidence?: readonly EvidenceReference[];
    confidence?: number;
    timestamp?: string;
  },
): ProvenanceRecord => Object.freeze({
  provenanceType,
  factLabel,
  evidence: options?.evidence ?? Object.freeze([]),
  confidence: options?.confidence ?? 0,
  timestamp: options?.timestamp ?? new Date().toISOString(),
});

const sanitizeSegment = (value: string): string => {
  const normalized = value.trim().toLowerCase().replace(/[^a-z0-9]+/gu, '.').replace(/^\.+|\.+$/gu, '');
  return normalized.length > 0 ? normalized : 'ref';
};

export const deterministicArchitectureProjectId = (name: string): ArchitectureProjectId =>
  `arch.project.${sanitizeSegment(name)}`;

export const deterministicArchitectureEngagementId = (projectId: string, phaseId: string): ArchitectureEngagementId =>
  `arch.engagement.${sanitizeSegment(projectId)}.${sanitizeSegment(phaseId)}`;

export const deterministicArchitectureArtifactId = (projectId: string, type: ArtifactType, version: number): ArchitectureArtifactId =>
  `arch.artifact.${sanitizeSegment(projectId)}.${sanitizeSegment(type)}.v${version.toString().padStart(4, '0')}`;
