import type { GovernanceDecision, GovernanceStatus } from '../../governance/models/index.js';
import { createSessionBinding, deterministicSessionBindingId, type GovernanceBinding, type SessionBinding, type SessionBindingStatus, type SessionMetadata, type SessionState } from '../models/index.js';
import { createSessionContext } from '../models/index.js';

export type GovernanceBindingInput = Readonly<{
  governanceId: string;
  executionId?: string;
  decision: GovernanceDecision;
  status: GovernanceStatus;
  bindingStatus?: SessionBindingStatus;
  safeSummary?: string;
  metadata?: SessionMetadata;
}>;

export type GovernanceBindingManagerResult = Readonly<{
  state: SessionState;
  binding: SessionBinding;
  governanceBinding: GovernanceBinding;
}>;

const appendBinding = (state: SessionState, binding: SessionBinding, contextPatch: Partial<SessionState['context']>): SessionState => Object.freeze({
  ...state,
  context: createSessionContext({ ...state.context, ...contextPatch }),
  bindings: Object.freeze([...state.bindings.filter((item) => item.bindingId !== binding.bindingId), binding].sort((left, right) => left.bindingId.localeCompare(right.bindingId))),
});

export const bindGovernanceToSession = (state: SessionState, input: GovernanceBindingInput): GovernanceBindingManagerResult => {
  const metadata = Object.freeze({
    ...(input.metadata ?? {}),
    governanceDecision: input.decision,
    governanceStatus: input.status,
    ...(input.executionId === undefined ? {} : { executionId: input.executionId }),
  });
  const bindingStatus = input.bindingStatus ?? 'completed';
  const bindingId = deterministicSessionBindingId(state.sessionId, 'governance', input.governanceId);
  const binding = createSessionBinding({
    bindingId,
    sessionId: state.sessionId,
    bindingType: 'governance',
    targetId: input.governanceId,
    status: bindingStatus,
    safeLabel: input.safeSummary ?? `Governance ${input.governanceId}`,
    metadata,
  });
  const governanceBinding: GovernanceBinding = Object.freeze({
    bindingId,
    sessionId: state.sessionId,
    governanceId: input.governanceId,
    ...(input.executionId === undefined ? {} : { executionId: input.executionId }),
    decision: input.decision,
    status: input.status,
    bindingStatus,
    ...(input.safeSummary === undefined ? {} : { safeSummary: input.safeSummary }),
    metadata,
  });
  return Object.freeze({
    state: appendBinding(state, binding, { activeGovernanceId: input.governanceId, lastGovernanceDecision: input.decision }),
    binding,
    governanceBinding,
  });
};

export const governanceBindingManager = Object.freeze({ bind: bindGovernanceToSession });
