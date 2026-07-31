import type { SessionState } from '../models/index.js';
import type { SessionRegistry } from '../registry/index.js';
import type { SessionStateStoreResult } from './session-state-store-result.js';

export type SessionStateStore = Readonly<{
  create(state: SessionState): SessionStateStoreResult;
  read(sessionId: string): SessionStateStoreResult;
  update(state: SessionState): SessionStateStoreResult;
  detach(sessionId: string): SessionStateStoreResult;
  list(): SessionStateStoreResult;
  snapshot(): SessionRegistry;
}>;
