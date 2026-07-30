import type { SessionMetadata, SessionState } from '../models/index.js';
import type { SessionRegistryEntry } from './session-registry-entry.js';
import type { SessionRegistryPolicy } from './session-registry-policy.js';
import { DEFAULT_SESSION_REGISTRY_POLICY } from './session-registry-policy.js';

export type SessionRegistry = Readonly<{
  entries: readonly SessionRegistryEntry[];
  metadata: SessionMetadata;
}>;

const entryFromState = (state: SessionState): SessionRegistryEntry => Object.freeze({
  sessionId: state.sessionId,
  type: state.type,
  status: state.status,
  ...(state.context.activeExecutionId === undefined ? {} : { activeExecutionId: state.context.activeExecutionId }),
  ...(state.context.activeStreamId === undefined ? {} : { activeStreamId: state.context.activeStreamId }),
  safeLabel: state.context.safeSummary ?? state.sessionId,
  metadata: Object.freeze({ ...state.metadata }),
});

export const createSessionRegistry = (
  states: readonly SessionState[],
  metadata: SessionMetadata = Object.freeze({}),
  policy: SessionRegistryPolicy = DEFAULT_SESSION_REGISTRY_POLICY,
): SessionRegistry => {
  const entries = [...states]
    .map(entryFromState)
    .sort((left, right) => left.sessionId.localeCompare(right.sessionId))
    .slice(0, policy.maxEntries);
  return Object.freeze({ entries: Object.freeze(entries), metadata: Object.freeze({ ...metadata }) });
};
