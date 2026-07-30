import { ENGINEERING_SCHEMA_VERSION, createEngineeringMetadata } from '../models.js';
import { type DebuggingSession, type FailureCategory, type RootCauseHypothesis, createDebuggingId } from './debugging-models.js';
import type { EngineeringResult } from '../errors.js';
import { createEngineeringResult, createEngineeringErrorResult, createEngineeringError } from '../errors.js';

export const MAX_DEBUG_ATTEMPTS = 3;

export type DebuggingService = Readonly<{
  createSession(failureCategory: FailureCategory, failureMessage: string, maxAttempts?: number): EngineeringResult<DebuggingSession>;
  addHypothesis(session: DebuggingSession, hypothesis: RootCauseHypothesis): EngineeringResult<DebuggingSession>;
  selectHypothesis(session: DebuggingSession, hypothesisIndex: number): EngineeringResult<DebuggingSession>;
  recordAttempt(session: DebuggingSession, resolved: boolean, resolution?: string): EngineeringResult<DebuggingSession>;
  checkExhausted(session: DebuggingSession): EngineeringResult<boolean>;
}>;

export const createDebuggingService = (): DebuggingService => {
  const createSession = (failureCategory: FailureCategory, failureMessage: string, maxAttempts: number = MAX_DEBUG_ATTEMPTS): EngineeringResult<DebuggingSession> => {
    const session: DebuggingSession = Object.freeze({
      schemaVersion: ENGINEERING_SCHEMA_VERSION,
      debuggingId: createDebuggingId(),
      failureCategory,
      failureMessage,
      hypotheses: Object.freeze([]),
      diagnosticActions: Object.freeze([]),
      maxAttempts,
      attemptsUsed: 0,
      resolved: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      metadata: createEngineeringMetadata(),
    });

    return createEngineeringResult(session);
  };

  const addHypothesis = (session: DebuggingSession, hypothesis: RootCauseHypothesis): EngineeringResult<DebuggingSession> => {
    const updated: DebuggingSession = Object.freeze({
      ...session,
      hypotheses: Object.freeze([...session.hypotheses, Object.freeze({ ...hypothesis, evidence: Object.freeze([...hypothesis.evidence]) })]),
      updatedAt: new Date().toISOString(),
    });

    return createEngineeringResult(updated);
  };

  const selectHypothesis = (session: DebuggingSession, hypothesisIndex: number): EngineeringResult<DebuggingSession> => {
    if (hypothesisIndex < 0 || hypothesisIndex >= session.hypotheses.length) {
      return createEngineeringErrorResult(
        createEngineeringError('DEBUGGING_EXHAUSTED', `Invalid hypothesis index: ${hypothesisIndex}`, undefined, 'DebuggingService'),
      );
    }

    const updated: DebuggingSession = Object.freeze({
      ...session,
      selectedHypothesis: session.hypotheses[hypothesisIndex],
      updatedAt: new Date().toISOString(),
    });

    return createEngineeringResult(updated);
  };

  const recordAttempt = (session: DebuggingSession, resolved: boolean, resolution?: string): EngineeringResult<DebuggingSession> => {
    const updated: DebuggingSession = Object.freeze({
      ...session,
      attemptsUsed: session.attemptsUsed + 1,
      resolved,
      resolution: resolved ? (resolution ?? 'Fixed') : undefined,
      updatedAt: new Date().toISOString(),
    });

    return createEngineeringResult(updated);
  };

  const checkExhausted = (session: DebuggingSession): EngineeringResult<boolean> => {
    return createEngineeringResult(session.attemptsUsed >= session.maxAttempts);
  };

  return Object.freeze({ createSession, addHypothesis, selectHypothesis, recordAttempt, checkExhausted });
};
