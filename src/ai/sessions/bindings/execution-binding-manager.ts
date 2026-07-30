import { createSessionBinding, deterministicSessionBindingId, type ExecutionBinding, type SessionBinding, type SessionBindingStatus, type SessionMetadata, type SessionState } from '../models/index.js';
import { createSessionContext } from '../models/index.js';

export type ExecutionBindingInput = Readonly<{
  executionId: string;
  status?: SessionBindingStatus;
  timelineRef?: string;
  metricsRef?: string;
  diagnosticsRef?: string;
  reportRef?: string;
  safeSummary?: string;
  metadata?: SessionMetadata;
}>;

export type ExecutionBindingManagerResult = Readonly<{
  state: SessionState;
  binding: SessionBinding;
  executionBinding: ExecutionBinding;
}>;

const appendBinding = (state: SessionState, binding: SessionBinding, contextPatch: Partial<SessionState['context']>): SessionState => Object.freeze({
  ...state,
  context: createSessionContext({ ...state.context, ...contextPatch }),
  bindings: Object.freeze([...state.bindings.filter((item) => item.bindingId !== binding.bindingId), binding].sort((left, right) => left.bindingId.localeCompare(right.bindingId))),
});

export const bindExecutionToSession = (state: SessionState, input: ExecutionBindingInput): ExecutionBindingManagerResult => {
  const metadata = Object.freeze({
    ...(input.metadata ?? {}),
    ...(input.timelineRef === undefined ? {} : { timelineRef: input.timelineRef }),
    ...(input.metricsRef === undefined ? {} : { metricsRef: input.metricsRef }),
    ...(input.diagnosticsRef === undefined ? {} : { diagnosticsRef: input.diagnosticsRef }),
    ...(input.reportRef === undefined ? {} : { reportRef: input.reportRef }),
  });
  const status = input.status ?? 'active';
  const bindingId = deterministicSessionBindingId(state.sessionId, 'execution', input.executionId);
  const binding = createSessionBinding({
    bindingId,
    sessionId: state.sessionId,
    bindingType: 'execution',
    targetId: input.executionId,
    status,
    safeLabel: input.safeSummary ?? `Execution ${input.executionId}`,
    metadata,
  });
  const executionBinding: ExecutionBinding = Object.freeze({
    bindingId,
    sessionId: state.sessionId,
    executionId: input.executionId,
    status,
    ...(input.timelineRef === undefined ? {} : { timelineRef: input.timelineRef }),
    ...(input.metricsRef === undefined ? {} : { metricsRef: input.metricsRef }),
    ...(input.diagnosticsRef === undefined ? {} : { diagnosticsRef: input.diagnosticsRef }),
    ...(input.reportRef === undefined ? {} : { reportRef: input.reportRef }),
    ...(input.safeSummary === undefined ? {} : { safeSummary: input.safeSummary }),
    metadata,
  });
  const statePatch = status === 'completed'
    ? { activeExecutionId: undefined, lastCompletedExecutionId: input.executionId }
    : { activeExecutionId: input.executionId };
  return Object.freeze({ state: appendBinding(state, binding, statePatch), binding, executionBinding });
};

export const executionBindingManager = Object.freeze({ bind: bindExecutionToSession });
