import type { GovernanceDecision } from '../../governance/models/index.js';

export type SessionContext = Readonly<{
  activeExecutionId?: string;
  activeStreamId?: string;
  activeGovernanceId?: string;
  activeReportId?: string;
  lastCompletedExecutionId?: string;
  lastCompletedStreamId?: string;
  lastGovernanceDecision?: GovernanceDecision;
  currentStage?: string;
  safeSummary?: string;
  tags: readonly string[];
}>;

export const EMPTY_SESSION_CONTEXT: SessionContext = Object.freeze({
  tags: Object.freeze([]),
});

type MutableSessionContext = { -readonly [Key in keyof SessionContext]?: SessionContext[Key] };

export const createSessionContext = (context: Partial<SessionContext> = {}): SessionContext => {
  const safeContext: MutableSessionContext = {};
  if (context.activeExecutionId !== undefined) safeContext.activeExecutionId = context.activeExecutionId;
  if (context.activeStreamId !== undefined) safeContext.activeStreamId = context.activeStreamId;
  if (context.activeGovernanceId !== undefined) safeContext.activeGovernanceId = context.activeGovernanceId;
  if (context.activeReportId !== undefined) safeContext.activeReportId = context.activeReportId;
  if (context.lastCompletedExecutionId !== undefined) safeContext.lastCompletedExecutionId = context.lastCompletedExecutionId;
  if (context.lastCompletedStreamId !== undefined) safeContext.lastCompletedStreamId = context.lastCompletedStreamId;
  if (context.lastGovernanceDecision !== undefined) safeContext.lastGovernanceDecision = context.lastGovernanceDecision;
  if (context.currentStage !== undefined) safeContext.currentStage = context.currentStage;
  if (context.safeSummary !== undefined) safeContext.safeSummary = context.safeSummary;
  return Object.freeze({
    ...safeContext,
    tags: Object.freeze([...(context.tags ?? [])]),
  });
};
