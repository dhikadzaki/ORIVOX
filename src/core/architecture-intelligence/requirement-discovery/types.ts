export const REQUIREMENT_DISCOVERY_SCHEMA_VERSION = '1.0';

export type RequirementDiscoveryType =
  | 'BUSINESS'
  | 'USER'
  | 'FUNCTIONAL'
  | 'NON_FUNCTIONAL'
  | 'TECHNICAL'
  | 'SECURITY'
  | 'COMPLIANCE'
  | 'DATA'
  | 'INTEGRATION'
  | 'OPERATIONAL'
  | 'MIGRATION'
  | 'CONSTRAINT'
  | 'ASSUMPTION';

export const REQUIREMENT_DISCOVERY_TYPES = Object.freeze([
  'BUSINESS',
  'USER',
  'FUNCTIONAL',
  'NON_FUNCTIONAL',
  'TECHNICAL',
  'SECURITY',
  'COMPLIANCE',
  'DATA',
  'INTEGRATION',
  'OPERATIONAL',
  'MIGRATION',
  'CONSTRAINT',
  'ASSUMPTION',
] as const satisfies readonly RequirementDiscoveryType[]);

export const isRequirementDiscoveryType = (value: unknown): value is RequirementDiscoveryType =>
  typeof value === 'string' && REQUIREMENT_DISCOVERY_TYPES.includes(value as RequirementDiscoveryType);

export type RequirementCandidateStatus =
  | 'raw'
  | 'candidate'
  | 'confirmed'
  | 'approved'
  | 'rejected'
  | 'superseded';

export const REQUIREMENT_CANDIDATE_STATUSES = Object.freeze([
  'raw',
  'candidate',
  'confirmed',
  'approved',
  'rejected',
  'superseded',
] as const satisfies readonly RequirementCandidateStatus[]);

export const isRequirementCandidateStatus = (value: unknown): value is RequirementCandidateStatus =>
  typeof value === 'string' && REQUIREMENT_CANDIDATE_STATUSES.includes(value as RequirementCandidateStatus);

export type RequirementPriority = 'critical' | 'high' | 'medium' | 'low';

export const REQUIREMENT_PRIORITIES = Object.freeze([
  'critical',
  'high',
  'medium',
  'low',
] as const satisfies readonly RequirementPriority[]);

export type IngestionSource =
  | 'raw_input'
  | 'structured_form'
  | 'document'
  | 'conversation'
  | 'repository_analysis'
  | 'tool_output'
  | 'model_candidate';

export const INGESTION_SOURCES = Object.freeze([
  'raw_input',
  'structured_form',
  'document',
  'conversation',
  'repository_analysis',
  'tool_output',
  'model_candidate',
] as const satisfies readonly IngestionSource[]);

export type RelationType = 'depends_on' | 'conflicts_with' | 'refines' | 'duplicates' | 'contradicts';

export const RELATION_TYPES = Object.freeze([
  'depends_on',
  'conflicts_with',
  'refines',
  'duplicates',
  'contradicts',
] as const satisfies readonly RelationType[]);

export type DetectionIssueType = 'duplicate' | 'contradiction' | 'ambiguity' | 'missing_detail';

export type RequirementCandidate = Readonly<{
  schemaVersion: typeof REQUIREMENT_DISCOVERY_SCHEMA_VERSION;
  candidateId: string;
  projectId: string;
  type: RequirementDiscoveryType;
  status: RequirementCandidateStatus;
  priority: RequirementPriority;
  title: string;
  description: string;
  ingestionSource: IngestionSource;
  sourceRef?: string;
  relations: readonly RequirementRelation[];
  detections: readonly DetectionIssue[];
  tags: readonly string[];
  version: number;
  createdAt: string;
  updatedAt: string;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

export type RequirementRelation = Readonly<{
  relationType: RelationType;
  targetCandidateId: string;
  description: string;
}>;

export type DetectionIssue = Readonly<{
  issueType: DetectionIssueType;
  description: string;
  relatedCandidateId?: string;
  confidence: number;
  evidence: string;
}>;

export type TracedRequirement = Readonly<{
  candidateId: string;
  artifactId: string;
  decisionId?: string;
  blueprintId?: string;
  implementationTaskId?: string;
}>;

export const createRequirementRelation = (
  relationType: RelationType,
  targetCandidateId: string,
  description: string = '',
): RequirementRelation => Object.freeze({ relationType, targetCandidateId, description });

export const createDetectionIssue = (
  issueType: DetectionIssueType,
  description: string,
  options?: {
    relatedCandidateId?: string;
    confidence?: number;
    evidence?: string;
  },
): DetectionIssue => Object.freeze({
  issueType,
  description,
  relatedCandidateId: options?.relatedCandidateId,
  confidence: options?.confidence ?? 0.5,
  evidence: options?.evidence ?? '',
});

const sanitizeSegment = (value: string): string => {
  const normalized = value.trim().toLowerCase().replace(/[^a-z0-9]+/gu, '.').replace(/^\.+|\.+$/gu, '');
  return normalized.length > 0 ? normalized : 'ref';
};

export const deterministicRequirementCandidateId = (projectId: string, type: RequirementDiscoveryType, index: number): string =>
  `req.candidate.${sanitizeSegment(projectId)}.${sanitizeSegment(type)}.${index.toString().padStart(4, '0')}`;

export const deterministicRequirementRelationId = (candidateId: string, targetId: string): string =>
  `req.relation.${sanitizeSegment(candidateId)}.${sanitizeSegment(targetId)}`;
