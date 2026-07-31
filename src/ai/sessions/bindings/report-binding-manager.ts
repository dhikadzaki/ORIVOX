import { createSessionBinding, deterministicSessionBindingId, type ReportBinding, type ReportBindingStatus, type SessionBinding, type SessionMetadata, type SessionState } from '../models/index.js';
import { createSessionContext } from '../models/index.js';

export type ReportBindingInput = Readonly<{
  reportId: string;
  executionId?: string;
  status?: ReportBindingStatus;
  safeSummary?: string;
  metadata?: SessionMetadata;
}>;

export type ReportBindingManagerResult = Readonly<{
  state: SessionState;
  binding: SessionBinding;
  reportBinding: ReportBinding;
}>;

const statusToBindingStatus = (status: ReportBindingStatus): SessionBinding['status'] => {
  if (status === 'ready') return 'completed';
  if (status === 'failed') return 'failed';
  if (status === 'detached') return 'detached';
  return 'active';
};

export const bindReportToSession = (state: SessionState, input: ReportBindingInput): ReportBindingManagerResult => {
  const status = input.status ?? 'ready';
  const metadata = Object.freeze({
    ...(input.metadata ?? {}),
    reportStatus: status,
    ...(input.executionId === undefined ? {} : { executionId: input.executionId }),
  });
  const bindingId = deterministicSessionBindingId(state.sessionId, 'report', input.reportId);
  const binding = createSessionBinding({
    bindingId,
    sessionId: state.sessionId,
    bindingType: 'report',
    targetId: input.reportId,
    status: statusToBindingStatus(status),
    safeLabel: input.safeSummary ?? `Report ${input.reportId}`,
    metadata,
  });
  const reportBinding: ReportBinding = Object.freeze({
    bindingId,
    sessionId: state.sessionId,
    reportId: input.reportId,
    ...(input.executionId === undefined ? {} : { executionId: input.executionId }),
    status,
    ...(input.safeSummary === undefined ? {} : { safeSummary: input.safeSummary }),
    metadata,
  });
  const nextState: SessionState = Object.freeze({
    ...state,
    context: createSessionContext({ ...state.context, activeReportId: input.reportId }),
    bindings: Object.freeze([...state.bindings.filter((item) => item.bindingId !== binding.bindingId), binding].sort((left, right) => left.bindingId.localeCompare(right.bindingId))),
  });
  return Object.freeze({ state: nextState, binding, reportBinding });
};

export const reportBindingManager = Object.freeze({ bind: bindReportToSession });
