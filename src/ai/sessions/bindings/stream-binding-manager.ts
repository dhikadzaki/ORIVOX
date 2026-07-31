import { createSessionBinding, deterministicSessionBindingId, type SessionBinding, type SessionBindingStatus, type SessionMetadata, type SessionState, type StreamBinding } from '../models/index.js';
import { createSessionContext } from '../models/index.js';

export type StreamBindingInput = Readonly<{
  streamId: string;
  executionId?: string;
  status?: SessionBindingStatus;
  lastSequence?: number;
  safeSummary?: string;
  metadata?: SessionMetadata;
}>;

export type StreamBindingManagerResult = Readonly<{
  state: SessionState;
  binding: SessionBinding;
  streamBinding: StreamBinding;
}>;

const appendBinding = (state: SessionState, binding: SessionBinding, contextPatch: Partial<SessionState['context']>): SessionState => Object.freeze({
  ...state,
  context: createSessionContext({ ...state.context, ...contextPatch }),
  bindings: Object.freeze([...state.bindings.filter((item) => item.bindingId !== binding.bindingId), binding].sort((left, right) => left.bindingId.localeCompare(right.bindingId))),
});

export const bindStreamToSession = (state: SessionState, input: StreamBindingInput): StreamBindingManagerResult => {
  const metadata = Object.freeze({
    ...(input.metadata ?? {}),
    ...(input.executionId === undefined ? {} : { executionId: input.executionId }),
    ...(input.lastSequence === undefined ? {} : { lastSequence: input.lastSequence }),
  });
  const status = input.status ?? 'active';
  const bindingId = deterministicSessionBindingId(state.sessionId, 'stream', input.streamId);
  const binding = createSessionBinding({
    bindingId,
    sessionId: state.sessionId,
    bindingType: 'stream',
    targetId: input.streamId,
    status,
    safeLabel: input.safeSummary ?? `Stream ${input.streamId}`,
    metadata,
  });
  const streamBinding: StreamBinding = Object.freeze({
    bindingId,
    sessionId: state.sessionId,
    streamId: input.streamId,
    ...(input.executionId === undefined ? {} : { executionId: input.executionId }),
    status,
    ...(input.lastSequence === undefined ? {} : { lastSequence: input.lastSequence }),
    ...(input.safeSummary === undefined ? {} : { safeSummary: input.safeSummary }),
    metadata,
  });
  const statePatch = status === 'completed'
    ? { activeStreamId: undefined, lastCompletedStreamId: input.streamId }
    : { activeStreamId: input.streamId };
  return Object.freeze({ state: appendBinding(state, binding, statePatch), binding, streamBinding });
};

export const streamBindingManager = Object.freeze({ bind: bindStreamToSession });
