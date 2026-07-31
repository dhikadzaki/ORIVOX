import type { Participant, Comment, ReviewRequest, ProjectRole } from './types.js';
import { deterministicParticipantId, deterministicCommentId, deterministicThreadId, deterministicReviewRequestId } from './types.js';

export interface CollaborationRepository {
  saveParticipant(participant: Participant): Promise<void>;
  loadParticipant(participantId: string): Promise<Participant | null>;
  listParticipants(projectId: string): Promise<readonly Participant[]>;
  saveComment(comment: Comment): Promise<void>;
  loadComment(commentId: string): Promise<Comment | null>;
  listComments(artifactId: string): Promise<readonly Comment[]>;
  saveReviewRequest(request: ReviewRequest): Promise<void>;
  loadReviewRequest(reviewRequestId: string): Promise<ReviewRequest | null>;
  listReviewRequests(projectId: string): Promise<readonly ReviewRequest[]>;
}

export type CreateParticipantInput = Readonly<{
  projectId: string;
  name: string;
  role: ProjectRole;
}>;

export type AddCommentInput = Readonly<{
  artifactId: string;
  authorId: string;
  content: string;
  threadId?: string;
  timestamp?: string;
}>;

export type CreateReviewRequestInput = Readonly<{
  artifactId: string;
  requestedBy: string;
  assignedReviewers: readonly string[];
  timestamp?: string;
}>;

export interface CollaborationService {
  createParticipant(input: CreateParticipantInput): Promise<Participant>;
  addComment(input: AddCommentInput): Promise<Comment>;
  requestReview(input: CreateReviewRequestInput): Promise<ReviewRequest>;
  listParticipants(projectId: string): Promise<readonly Participant[]>;
  listComments(artifactId: string): Promise<readonly Comment[]>;
}

export const createCollaborationService = (
  repo: CollaborationRepository,
): CollaborationService => {
  const createParticipant = async (input: CreateParticipantInput): Promise<Participant> => {
    const participantId = deterministicParticipantId(input.projectId, input.name);
    const participant: Participant = Object.freeze({
      participantId,
      name: input.name.trim(),
      role: input.role,
      projectId: input.projectId,
    });
    await repo.saveParticipant(participant);
    return participant;
  };

  const addComment = async (input: AddCommentInput): Promise<Comment> => {
    const timestamp = input.timestamp ?? new Date().toISOString();
    const existing = await repo.listComments(input.artifactId);
    const commentId = deterministicCommentId(input.artifactId, existing.length + 1);
    const threadId = input.threadId ?? deterministicThreadId(input.artifactId, 1);
    const comment: Comment = Object.freeze({
      commentId,
      artifactId: input.artifactId,
      authorId: input.authorId,
      content: input.content.trim(),
      threadId,
      createdAt: timestamp,
    });
    await repo.saveComment(comment);
    return comment;
  };

  const requestReview = async (input: CreateReviewRequestInput): Promise<ReviewRequest> => {
    const timestamp = input.timestamp ?? new Date().toISOString();
    const reviewRequestId = deterministicReviewRequestId(input.artifactId, 1);
    const request: ReviewRequest = Object.freeze({
      reviewRequestId,
      artifactId: input.artifactId,
      requestedBy: input.requestedBy,
      assignedReviewers: Object.freeze([...input.assignedReviewers]),
      status: 'pending',
      createdAt: timestamp,
      updatedAt: timestamp,
    });
    await repo.saveReviewRequest(request);
    return request;
  };

  const listParticipants = async (projectId: string): Promise<readonly Participant[]> => {
    return repo.listParticipants(projectId);
  };

  const listComments = async (artifactId: string): Promise<readonly Comment[]> => {
    return repo.listComments(artifactId);
  };

  return Object.freeze({ createParticipant, addComment, requestReview, listParticipants, listComments }) satisfies CollaborationService;
};
