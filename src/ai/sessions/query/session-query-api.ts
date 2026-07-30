import type { ExecutionBinding, GovernanceBinding, ReportBinding, SessionBinding, SessionContext, SessionSnapshot, SessionStatus, StreamBinding } from '../models/index.js';

export type SessionQueryApi = Readonly<{
  getSessionStatus(): SessionStatus;
  getSessionContext(): SessionContext;
  getSessionBindings(): readonly SessionBinding[];
  getExecutionBindings(): readonly ExecutionBinding[];
  getStreamBindings(): readonly StreamBinding[];
  getGovernanceBindings(): readonly GovernanceBinding[];
  getReportBindings(): readonly ReportBinding[];
  getActiveExecutionId(): string | undefined;
  getActiveStreamId(): string | undefined;
  getLastGovernanceDecision(): string | undefined;
  canResume(): boolean;
}>;

export const createSessionQueryApi = (snapshot: SessionSnapshot): SessionQueryApi => Object.freeze({
  getSessionStatus: (): SessionStatus => snapshot.status,
  getSessionContext: (): SessionContext => snapshot.context,
  getSessionBindings: (): readonly SessionBinding[] => snapshot.bindings,
  getExecutionBindings: (): readonly ExecutionBinding[] => snapshot.executionBindings,
  getStreamBindings: (): readonly StreamBinding[] => snapshot.streamBindings,
  getGovernanceBindings: (): readonly GovernanceBinding[] => snapshot.governanceBindings,
  getReportBindings: (): readonly ReportBinding[] => snapshot.reportBindings,
  getActiveExecutionId: (): string | undefined => snapshot.context.activeExecutionId,
  getActiveStreamId: (): string | undefined => snapshot.context.activeStreamId,
  getLastGovernanceDecision: (): string | undefined => snapshot.context.lastGovernanceDecision,
  canResume: (): boolean => !['closed', 'expired'].includes(snapshot.status),
});
