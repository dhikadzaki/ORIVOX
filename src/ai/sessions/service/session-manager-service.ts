import {
  SESSION_SCHEMA_VERSION,
  createSessionContext,
  createSessionError,
  createSessionMetadata,
  deterministicSessionId,
  type ExecutionBinding,
  type GovernanceBinding,
  type ReportBinding,
  type SessionContext,
  type SessionError,
  type SessionMetadata,
  type SessionResumeCursor,
  type SessionResumePlan,
  type SessionSnapshot,
  type SessionState,
  type SessionStatus,
  type SessionType,
  type SessionWarning,
  type StreamBinding,
} from '../models/index.js';
import {
  bindExecutionToSession,
  bindGovernanceToSession,
  bindReportToSession,
  bindStreamToSession,
  type ExecutionBindingInput,
  type GovernanceBindingInput,
  type ReportBindingInput,
  type StreamBindingInput,
} from '../bindings/index.js';
import { createSessionLifecycleTransition, validateSessionLifecycleTransition } from '../lifecycle/index.js';
import { planSessionResume } from '../resume/index.js';
import { createInMemorySessionStateStore, type SessionStateStore } from '../store/index.js';
import { createSessionValidationResult, validateSessionSecurity, validateSessionStateInput, type SessionValidationResult } from '../validation/index.js';

export type CreateSessionInput = Readonly<{
  sessionId?: string;
  type?: SessionType;
  status?: SessionStatus;
  safeSummary?: string;
  tags?: readonly string[];
  context?: Partial<SessionContext>;
  metadata?: SessionMetadata;
}>;

export type SessionServiceResult = Readonly<{
  ok: boolean;
  state?: SessionState;
  snapshot?: SessionSnapshot;
  resumePlan?: SessionResumePlan;
  validation: SessionValidationResult;
  warnings: readonly SessionWarning[];
  errors: readonly SessionError[];
  metadata: SessionMetadata;
}>;

export type SessionManagerService = Readonly<{
  createSession(input?: CreateSessionInput): SessionServiceResult;
  openSession(sessionId: string): SessionServiceResult;
  activateSession(sessionId: string): SessionServiceResult;
  idleSession(sessionId: string): SessionServiceResult;
  suspendSession(sessionId: string): SessionServiceResult;
  completeSession(sessionId: string): SessionServiceResult;
  closeSession(sessionId: string): SessionServiceResult;
  bindExecution(sessionId: string, input: ExecutionBindingInput): SessionServiceResult;
  bindStream(sessionId: string, input: StreamBindingInput): SessionServiceResult;
  bindGovernance(sessionId: string, input: GovernanceBindingInput): SessionServiceResult;
  bindReport(sessionId: string, input: ReportBindingInput): SessionServiceResult;
  detachBinding(sessionId: string, bindingId: string): SessionServiceResult;
  resumeSession(cursor: SessionResumeCursor): SessionServiceResult;
  querySession(sessionId: string): SessionServiceResult;
  getSessionSnapshot(sessionId: string): SessionServiceResult;
  listSessions(): readonly SessionSnapshot[];
}>;

const emptyValidation = createSessionValidationResult();

const sortById = <T extends Readonly<{ bindingId: string }>>(items: readonly T[]): readonly T[] =>
  Object.freeze([...items].sort((left, right) => left.bindingId.localeCompare(right.bindingId)));

const makeResult = (details: Partial<SessionServiceResult> = {}): SessionServiceResult => Object.freeze({
  ok: details.ok ?? (details.errors === undefined || details.errors.length === 0),
  ...(details.state === undefined ? {} : { state: details.state }),
  ...(details.snapshot === undefined ? {} : { snapshot: details.snapshot }),
  ...(details.resumePlan === undefined ? {} : { resumePlan: details.resumePlan }),
  validation: details.validation ?? emptyValidation,
  warnings: Object.freeze([...(details.warnings ?? details.validation?.warnings ?? [])]),
  errors: Object.freeze([...(details.errors ?? details.validation?.errors ?? [])]),
  metadata: createSessionMetadata(details.metadata),
});

export const createSessionManagerService = (store: SessionStateStore = createInMemorySessionStateStore()): SessionManagerService => {
  let executionBindings: readonly ExecutionBinding[] = Object.freeze([]);
  let streamBindings: readonly StreamBinding[] = Object.freeze([]);
  let governanceBindings: readonly GovernanceBinding[] = Object.freeze([]);
  let reportBindings: readonly ReportBinding[] = Object.freeze([]);

  const toSnapshot = (state: SessionState): SessionSnapshot => Object.freeze({
    schemaVersion: state.schemaVersion,
    sessionId: state.sessionId,
    type: state.type,
    status: state.status,
    context: state.context,
    bindings: Object.freeze([...state.bindings]),
    executionBindings: sortById(executionBindings.filter((binding) => binding.sessionId === state.sessionId)),
    streamBindings: sortById(streamBindings.filter((binding) => binding.sessionId === state.sessionId)),
    governanceBindings: sortById(governanceBindings.filter((binding) => binding.sessionId === state.sessionId)),
    reportBindings: sortById(reportBindings.filter((binding) => binding.sessionId === state.sessionId)),
    warnings: Object.freeze([...state.warnings]),
    errors: Object.freeze([...state.errors]),
    metadata: createSessionMetadata(state.metadata),
  });

  const resultFromState = (state: SessionState, validation: SessionValidationResult = emptyValidation): SessionServiceResult => makeResult({
    ok: validation.valid,
    state,
    snapshot: toSnapshot(state),
    validation,
    metadata: state.metadata,
  });

  const notFound = (sessionId: string): SessionServiceResult => {
    const errors = Object.freeze([createSessionError('SESSION_STORE_NOT_FOUND', 'not_found', 'Session was not found.', Object.freeze({ sessionId }))]);
    return makeResult({ ok: false, validation: createSessionValidationResult({ valid: false, errors }), errors, metadata: Object.freeze({ sessionId }) });
  };

  const readState = (sessionId: string): SessionState | undefined => store.read(sessionId).state;

  const commitState = (state: SessionState): SessionServiceResult => {
    const validation = validateSessionStateInput(state);
    if (!validation.valid) return makeResult({ ok: false, validation });
    const result = store.update(state);
    if (result.state === undefined) return makeResult({ ok: false, errors: result.errors, warnings: result.warnings, metadata: result.metadata });
    return resultFromState(result.state, validation);
  };

  const transition = (sessionId: string, to: SessionStatus): SessionServiceResult => {
    const state = readState(sessionId);
    if (state === undefined) return notFound(sessionId);
    const lifecycleValidation = validateSessionLifecycleTransition(createSessionLifecycleTransition({
      sessionId,
      from: state.status,
      to,
      safeSummary: `Session transition ${state.status} -> ${to}.`,
      metadata: Object.freeze({}),
    }));
    const validation = createSessionValidationResult({
      valid: lifecycleValidation.valid,
      errors: lifecycleValidation.errors,
    });
    if (!validation.valid) return makeResult({ ok: false, state, snapshot: toSnapshot(state), validation, metadata: state.metadata });
    return commitState(Object.freeze({ ...state, status: to }));
  };

  const validateBindingInput = (input: unknown): SessionValidationResult => validateSessionSecurity(input);

  const bind = <TCreated extends Readonly<{ state: SessionState }>>(
    sessionId: string,
    input: unknown,
    create: (state: SessionState) => TCreated,
    appendTypedBinding: (created: TCreated) => void,
  ): SessionServiceResult => {
    const state = readState(sessionId);
    if (state === undefined) return notFound(sessionId);
    const validation = validateBindingInput(input);
    if (!validation.valid) return makeResult({ ok: false, state, snapshot: toSnapshot(state), validation, metadata: state.metadata });
    const created = create(state);
    appendTypedBinding(created);
    return commitState(created.state);
  };

  const service: SessionManagerService = Object.freeze({
    createSession: (input = {}): SessionServiceResult => {
      const state: SessionState = Object.freeze({
        schemaVersion: SESSION_SCHEMA_VERSION,
        sessionId: input.sessionId ?? deterministicSessionId('managed', 0),
        type: input.type ?? 'general',
        status: input.status ?? 'created',
        context: createSessionContext({ ...(input.context ?? {}), safeSummary: input.safeSummary ?? input.context?.safeSummary, tags: input.tags ?? input.context?.tags ?? Object.freeze([]) }),
        bindings: Object.freeze([]),
        warnings: Object.freeze([]),
        errors: Object.freeze([]),
        metadata: createSessionMetadata(input.metadata),
      });
      const validation = validateSessionStateInput(state);
      if (!validation.valid) return makeResult({ ok: false, validation });
      const result = store.create(state);
      if (result.state === undefined) return makeResult({ ok: false, errors: result.errors, warnings: result.warnings, metadata: result.metadata });
      return resultFromState(result.state, validation);
    },
    openSession: (sessionId): SessionServiceResult => transition(sessionId, 'open'),
    activateSession: (sessionId): SessionServiceResult => transition(sessionId, 'active'),
    idleSession: (sessionId): SessionServiceResult => transition(sessionId, 'idle'),
    suspendSession: (sessionId): SessionServiceResult => transition(sessionId, 'suspended'),
    completeSession: (sessionId): SessionServiceResult => transition(sessionId, 'completed'),
    closeSession: (sessionId): SessionServiceResult => transition(sessionId, 'closed'),
    bindExecution: (sessionId, input): SessionServiceResult => bind(
      sessionId,
      input,
      (state) => bindExecutionToSession(state, input),
      (created) => { executionBindings = sortById([...executionBindings.filter((item) => item.bindingId !== created.executionBinding.bindingId), created.executionBinding]); },
    ),
    bindStream: (sessionId, input): SessionServiceResult => bind(
      sessionId,
      input,
      (state) => bindStreamToSession(state, input),
      (created) => { streamBindings = sortById([...streamBindings.filter((item) => item.bindingId !== created.streamBinding.bindingId), created.streamBinding]); },
    ),
    bindGovernance: (sessionId, input): SessionServiceResult => bind(
      sessionId,
      input,
      (state) => bindGovernanceToSession(state, input),
      (created) => { governanceBindings = sortById([...governanceBindings.filter((item) => item.bindingId !== created.governanceBinding.bindingId), created.governanceBinding]); },
    ),
    bindReport: (sessionId, input): SessionServiceResult => bind(
      sessionId,
      input,
      (state) => bindReportToSession(state, input),
      (created) => { reportBindings = sortById([...reportBindings.filter((item) => item.bindingId !== created.reportBinding.bindingId), created.reportBinding]); },
    ),
    detachBinding: (sessionId, bindingId): SessionServiceResult => {
      const state = readState(sessionId);
      if (state === undefined) return notFound(sessionId);
      if (!state.bindings.some((binding) => binding.bindingId === bindingId)) {
        const errors = Object.freeze([createSessionError('SESSION_SERVICE_BINDING_NOT_FOUND', 'binding', 'Session binding was not found.', Object.freeze({ bindingId }))]);
        return makeResult({ ok: false, state, snapshot: toSnapshot(state), validation: createSessionValidationResult({ valid: false, errors }), errors, metadata: state.metadata });
      }
      executionBindings = Object.freeze(executionBindings.filter((binding) => binding.bindingId !== bindingId));
      streamBindings = Object.freeze(streamBindings.filter((binding) => binding.bindingId !== bindingId));
      governanceBindings = Object.freeze(governanceBindings.filter((binding) => binding.bindingId !== bindingId));
      reportBindings = Object.freeze(reportBindings.filter((binding) => binding.bindingId !== bindingId));
      return commitState(Object.freeze({ ...state, bindings: Object.freeze(state.bindings.filter((binding) => binding.bindingId !== bindingId)) }));
    },
    resumeSession: (cursor): SessionServiceResult => {
      const state = readState(cursor.sessionId);
      if (state === undefined) return notFound(cursor.sessionId);
      const planned = planSessionResume(state, cursor);
      if (!planned.valid) return makeResult({ ok: false, state, snapshot: toSnapshot(state), validation: createSessionValidationResult({ valid: false, errors: planned.errors }), errors: planned.errors, metadata: planned.plan.metadata });
      return makeResult({ ok: planned.plan.resumable, state, snapshot: toSnapshot(state), resumePlan: planned.plan, metadata: planned.plan.metadata });
    },
    querySession: (sessionId): SessionServiceResult => {
      const state = readState(sessionId);
      return state === undefined ? notFound(sessionId) : resultFromState(state);
    },
    getSessionSnapshot: (sessionId): SessionServiceResult => service.querySession(sessionId),
    listSessions: (): readonly SessionSnapshot[] => Object.freeze(store.list().states.map(toSnapshot)),
  });

  return service;
};
