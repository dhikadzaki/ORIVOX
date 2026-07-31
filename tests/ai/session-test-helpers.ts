import {
  SESSION_SCHEMA_VERSION,
  createSessionContext,
  createSessionManagerService,
  createSessionMetadata,
  type CreateSessionInput,
  type SessionManagerService,
  type SessionState,
} from '../../src/ai/sessions/index.js';

export const sessionTestMetadata = Object.freeze({ source: 'session-test' });

export const sampleSessionState = (overrides: Partial<SessionState> = {}): SessionState => Object.freeze({
  schemaVersion: SESSION_SCHEMA_VERSION,
  sessionId: 'session.test.000001',
  type: 'architecture_design',
  status: 'created',
  context: createSessionContext({ safeSummary: 'Safe test session.', tags: Object.freeze(['test']) }),
  bindings: Object.freeze([]),
  warnings: Object.freeze([]),
  errors: Object.freeze([]),
  metadata: createSessionMetadata(sessionTestMetadata),
  ...overrides,
});

export const createStartedSession = (input: CreateSessionInput = {}): Readonly<{ service: SessionManagerService; sessionId: string }> => {
  const service = createSessionManagerService();
  const sessionId = input.sessionId ?? 'session.test.000001';
  service.createSession({
    sessionId,
    type: 'architecture_design',
    safeSummary: 'Safe test session.',
    tags: Object.freeze(['test']),
    metadata: sessionTestMetadata,
    ...input,
  });
  service.openSession(sessionId);
  service.activateSession(sessionId);
  return Object.freeze({ service, sessionId });
};
