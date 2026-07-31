export const COLLABORATION_SCHEMA_VERSION = '1.0';

export type ProjectRole = 'architect' | 'reviewer' | 'approver' | 'contributor' | 'observer';

export const PROJECT_ROLES = Object.freeze([
  'architect', 'reviewer', 'approver', 'contributor', 'observer',
] as const satisfies readonly ProjectRole[]);

export const isProjectRole = (value: unknown): value is ProjectRole =>
  typeof value === 'string' && PROJECT_ROLES.includes(value as ProjectRole);

export type Participant = Readonly<{
  participantId: string;
  name: string;
  role: ProjectRole;
  projectId: string;
}>;

export type ArtifactOwnership = Readonly<{
  ownershipId: string;
  artifactId: string;
  ownerId: string;
  projectId: string;
}>;

export type ReviewerAssignment = Readonly<{
  assignmentId: string;
  artifactId: string;
  reviewerId: string;
  projectId: string;
}>;

export type ApproverAssignment = Readonly<{
  assignmentId: string;
  artifactId: string;
  approverId: string;
  projectId: string;
}>;

export type Comment = Readonly<{
  commentId: string;
  artifactId: string;
  authorId: string;
  content: string;
  threadId: string;
  createdAt: string;
}>;

export type DiscussionThread = Readonly<{
  threadId: string;
  artifactId: string;
  comments: readonly Comment[];
  status: 'open' | 'resolved' | 'closed';
}>;

export type ReviewRequest = Readonly<{
  reviewRequestId: string;
  artifactId: string;
  requestedBy: string;
  assignedReviewers: readonly string[];
  status: 'pending' | 'in_review' | 'changes_requested' | 'approved';
  createdAt: string;
  updatedAt: string;
}>;

export type ChangeRequest = Readonly<{
  changeRequestId: string;
  reviewRequestId: string;
  authorId: string;
  description: string;
  suggestedChange: string;
  status: 'open' | 'accepted' | 'rejected';
  createdAt: string;
}>;

export type Resolution = Readonly<{
  resolutionId: string;
  changeRequestId: string;
  resolvedBy: string;
  resolution: string;
  resolvedAt: string;
}>;

export type AcceptedRecommendation = Readonly<{
  recommendationId: string;
  artifactId: string;
  acceptedBy: string;
  acceptedAt: string;
  rationale: string;
}>;

export type RejectedRecommendation = Readonly<{
  recommendationId: string;
  artifactId: string;
  rejectedBy: string;
  rejectedAt: string;
  reason: string;
}>;

export type UserCorrection = Readonly<{
  correctionId: string;
  artifactId: string;
  correctedBy: string;
  originalContent: string;
  correctedContent: string;
  correctedAt: string;
}>;

export type DecisionDelegation = Readonly<{
  delegationId: string;
  artifactId: string;
  delegatedBy: string;
  delegatedTo: string;
  scope: string;
  expiresAt?: string;
  createdAt: string;
}>;

export type ApprovalScope = Readonly<{
  scopeId: string;
  artifactId: string;
  requiredApprovers: readonly string[];
  minApprovals: number;
}>;

export type ReviewerConflict = Readonly<{
  conflictId: string;
  artifactId: string;
  reviewerIds: readonly string[];
  description: string;
  status: 'open' | 'resolved';
  resolvedAt?: string;
}>;

export type ConcurrentEdit = Readonly<{
  editId: string;
  artifactId: string;
  userId: string;
  startedAt: string;
  completedAt?: string;
}>;

export type OptimisticConcurrency = Readonly<{
  artifactId: string;
  expectedVersion: number;
  actualVersion: number;
  conflictedAt: string;
}>;

export type ArtifactLock = Readonly<{
  lockId: string;
  artifactId: string;
  lockedBy: string;
  lockedAt: string;
  expiresAt?: string;
}>;

export type NotificationEvent = Readonly<{
  eventId: string;
  type: 'review_requested' | 'review_completed' | 'change_requested' | 'approved' | 'mention';
  recipientId: string;
  artifactId: string;
  message: string;
  read: boolean;
  createdAt: string;
}>;

export type ReviewDeadline = Readonly<{
  deadlineId: string;
  reviewRequestId: string;
  deadlineAt: string;
  reminderSent: boolean;
  escalated: boolean;
}>;

export type CollaborationMetrics = Readonly<{
  projectId: string;
  totalParticipants: number;
  totalComments: number;
  totalReviewRequests: number;
  openChangeRequests: number;
  averageReviewTimeMs: number;
}>;

export const sanitizeSegment = (value: string): string => {
  const normalized = value.trim().toLowerCase().replace(/[^a-z0-9]+/gu, '.').replace(/^\.+|\.+$/gu, '');
  return normalized.length > 0 ? normalized : 'ref';
};

export const deterministicParticipantId = (projectId: string, name: string): string =>
  `participant.${sanitizeSegment(projectId)}.${sanitizeSegment(name)}`;

export const deterministicCommentId = (artifactId: string, index: number): string =>
  `comment.${sanitizeSegment(artifactId)}.${index.toString().padStart(3, '0')}`;

export const deterministicThreadId = (artifactId: string, index: number): string =>
  `thread.${sanitizeSegment(artifactId)}.${index.toString().padStart(3, '0')}`;

export const deterministicReviewRequestId = (artifactId: string, index: number): string =>
  `review.${sanitizeSegment(artifactId)}.${index.toString().padStart(3, '0')}`;

export const deterministicChangeRequestId = (reviewRequestId: string, index: number): string =>
  `change.${sanitizeSegment(reviewRequestId)}.${index.toString().padStart(3, '0')}`;

export const deterministicOwnershipId = (artifactId: string, ownerId: string): string =>
  `ownership.${sanitizeSegment(artifactId)}.${sanitizeSegment(ownerId)}`;

export const deterministicAssignmentId = (artifactId: string, userId: string): string =>
  `assignment.${sanitizeSegment(artifactId)}.${sanitizeSegment(userId)}`;
