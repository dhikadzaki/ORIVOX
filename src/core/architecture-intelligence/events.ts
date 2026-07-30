import type { ArchitectureMetadata } from './models.js';

type ArchitectureProjectId = string;
type ArchitectureEngagementId = string;
type ArchitectureArtifactId = string;
type ArchitectureIntelligenceErrorCode = string;

export type ArchitectureEventType =
  | 'orivox.architecture.project.created'
  | 'orivox.architecture.project.status_changed'
  | 'orivox.architecture.project.completed'
  | 'orivox.architecture.project.cancelled'
  | 'orivox.architecture.engagement.created'
  | 'orivox.architecture.engagement.status_changed'
  | 'orivox.architecture.artifact.created'
  | 'orivox.architecture.artifact.updated'
  | 'orivox.architecture.artifact.status_changed'
  | 'orivox.architecture.artifact.superseded'
  | 'orivox.architecture.requirement.candidate_created'
  | 'orivox.architecture.requirement.confirmed'
  | 'orivox.architecture.assumption.invalidated'
  | 'orivox.architecture.quality_scenario.created'
  | 'orivox.architecture.domain.context_created'
  | 'orivox.architecture.candidate.generated'
  | 'orivox.architecture.decision.proposed'
  | 'orivox.architecture.decision.approved'
  | 'orivox.architecture.blueprint.generated'
  | 'orivox.architecture.review.completed'
  | 'orivox.architecture.risk.accepted'
  | 'orivox.architecture.roadmap.generated'
  | 'orivox.architecture.repository.analyzed'
  | 'orivox.architecture.change.proposed'
  | 'orivox.architecture.drift.detected'
  | 'orivox.architecture.knowledge_update.proposed'
  | 'orivox.architecture.error.occurred';

export const ARCHITECTURE_EVENT_TYPES = Object.freeze([
  'orivox.architecture.project.created',
  'orivox.architecture.project.status_changed',
  'orivox.architecture.project.completed',
  'orivox.architecture.project.cancelled',
  'orivox.architecture.engagement.created',
  'orivox.architecture.engagement.status_changed',
  'orivox.architecture.artifact.created',
  'orivox.architecture.artifact.updated',
  'orivox.architecture.artifact.status_changed',
  'orivox.architecture.artifact.superseded',
  'orivox.architecture.requirement.candidate_created',
  'orivox.architecture.requirement.confirmed',
  'orivox.architecture.assumption.invalidated',
  'orivox.architecture.quality_scenario.created',
  'orivox.architecture.domain.context_created',
  'orivox.architecture.candidate.generated',
  'orivox.architecture.decision.proposed',
  'orivox.architecture.decision.approved',
  'orivox.architecture.blueprint.generated',
  'orivox.architecture.review.completed',
  'orivox.architecture.risk.accepted',
  'orivox.architecture.roadmap.generated',
  'orivox.architecture.repository.analyzed',
  'orivox.architecture.change.proposed',
  'orivox.architecture.drift.detected',
  'orivox.architecture.knowledge_update.proposed',
  'orivox.architecture.error.occurred',
] as const satisfies readonly ArchitectureEventType[]);

export const isArchitectureEventType = (value: unknown): value is ArchitectureEventType =>
  typeof value === 'string' && ARCHITECTURE_EVENT_TYPES.includes(value as ArchitectureEventType);

export type ArchitectureEvent = Readonly<{
  eventId: string;
  correlationId: string;
  eventType: ArchitectureEventType;
  projectId?: ArchitectureProjectId;
  engagementId?: ArchitectureEngagementId;
  artifactId?: ArchitectureArtifactId;
  errorCode?: ArchitectureIntelligenceErrorCode;
  executionId?: string;
  sessionId?: string;
  actorId?: string;
  safeSummary: string;
  timestamp: string;
  version: string;
  metadata: ArchitectureMetadata;
}>;

export const ARCHITECTURE_EVENT_VERSION = '1.0';

const sanitizeSegment = (value: string): string => {
  const normalized = value.trim().toLowerCase().replace(/[^a-z0-9]+/gu, '.').replace(/^\.+|\.+$/gu, '');
  return normalized.length > 0 ? normalized : 'ref';
};

export const deterministicArchitectureEventId = (correlationId: string, sequence: number): string => {
  if (!Number.isInteger(sequence) || sequence < 0) throw new Error('sequence must be a non-negative integer');
  return `arch.event.${sanitizeSegment(correlationId)}.${sequence.toString().padStart(6, '0')}`;
};
