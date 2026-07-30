import { createSessionError, type SessionState } from '../models/index.js';
import { createSessionRegistry } from '../registry/index.js';
import type { SessionRegistry } from '../registry/index.js';
import type { SessionStateStore } from './session-state-store.js';
import { createSessionStateStoreResult } from './session-state-store-result.js';
import type { SessionStateStoreResult } from './session-state-store-result.js';

export const createInMemorySessionStateStore = (initialStates: readonly SessionState[] = []): SessionStateStore => {
  let states = Object.freeze([...initialStates].sort((left, right) => left.sessionId.localeCompare(right.sessionId)));

  const replaceState = (state: SessionState): void => {
    states = Object.freeze([...states.filter((item) => item.sessionId !== state.sessionId), state].sort((left, right) => left.sessionId.localeCompare(right.sessionId)));
  };

  return Object.freeze({
    create: (state): SessionStateStoreResult => {
      if (states.some((item) => item.sessionId === state.sessionId)) {
        return createSessionStateStoreResult({ ok: false, errors: Object.freeze([createSessionError('SESSION_STORE_DUPLICATE', 'store', 'Session already exists.')]) });
      }
      replaceState(state);
      return createSessionStateStoreResult({ state, states });
    },
    read: (sessionId): SessionStateStoreResult => {
      const state = states.find((item) => item.sessionId === sessionId);
      if (state === undefined) {
        return createSessionStateStoreResult({ ok: false, errors: Object.freeze([createSessionError('SESSION_STORE_NOT_FOUND', 'not_found', 'Session was not found.')]) });
      }
      return createSessionStateStoreResult({ state, states });
    },
    update: (state): SessionStateStoreResult => {
      if (!states.some((item) => item.sessionId === state.sessionId)) {
        return createSessionStateStoreResult({ ok: false, errors: Object.freeze([createSessionError('SESSION_STORE_NOT_FOUND', 'not_found', 'Session was not found.')]) });
      }
      replaceState(state);
      return createSessionStateStoreResult({ state, states });
    },
    detach: (sessionId): SessionStateStoreResult => {
      const state = states.find((item) => item.sessionId === sessionId);
      if (state === undefined) {
        return createSessionStateStoreResult({ ok: false, errors: Object.freeze([createSessionError('SESSION_STORE_NOT_FOUND', 'not_found', 'Session was not found.')]) });
      }
      states = Object.freeze(states.filter((item) => item.sessionId !== sessionId));
      return createSessionStateStoreResult({ state, states });
    },
    list: (): SessionStateStoreResult => createSessionStateStoreResult({ states }),
    snapshot: (): SessionRegistry => createSessionRegistry(states),
  });
};
