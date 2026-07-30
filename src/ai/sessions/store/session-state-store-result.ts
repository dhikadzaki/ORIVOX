import type { SessionError, SessionMetadata, SessionState, SessionWarning } from '../models/index.js';

export type SessionStateStoreResult = Readonly<{
  ok: boolean;
  state?: SessionState;
  states: readonly SessionState[];
  warnings: readonly SessionWarning[];
  errors: readonly SessionError[];
  metadata: SessionMetadata;
}>;

export const createSessionStateStoreResult = (details: Partial<SessionStateStoreResult> = {}): SessionStateStoreResult => Object.freeze({
  ok: details.ok ?? true,
  ...(details.state === undefined ? {} : { state: details.state }),
  states: Object.freeze([...(details.states ?? [])]),
  warnings: Object.freeze([...(details.warnings ?? [])]),
  errors: Object.freeze([...(details.errors ?? [])]),
  metadata: Object.freeze({ ...(details.metadata ?? {}) }),
});
