import {
  createStableRequirementId,
  validateRequirementsSession,
  type RequirementsAnalysis,
  type RequirementsSection,
  type RequirementsSession,
  type RequirementsSessionMode,
  type RequirementsSessionTurn,
} from '../../core/requirements/index.js';
import type { RequirementsSessionRepository } from '../ports/requirements-session-repository.js';
import {
  RequirementsApplicationError,
  analyzeRequirements,
  ensureRequirementsWorkspace,
  persistRequirementsAnalysis,
  type RequirementsAnalysisResult,
  type RequirementsServiceDependencies,
} from './requirements-service.js';

const MAX_SESSION_TURNS = 50;

const ANSWER_LABELS: Partial<Record<RequirementsSection, string>> = {
  projectGoal: 'Project Goal',
  problemStatement: 'Problem Statement',
  stakeholders: 'Stakeholders',
  actors: 'Actors',
  functionalRequirements: 'Functional Requirement',
  nonFunctionalRequirements: 'Non-Functional Requirement',
  businessRules: 'Business Rule',
  constraints: 'Constraint',
  assumptions: 'Assumption',
  entities: 'Entities',
  boundedContexts: 'Bounded Context',
  domainEvents: 'Domain Event',
  risks: 'Risk',
  ambiguities: 'Assumption',
  clarificationQuestions: 'Assumption',
};

export interface RequirementsSessionDependencies
  extends RequirementsServiceDependencies {
  sessionRepository: RequirementsSessionRepository;
}

export interface StartRequirementsSessionOptions {
  mode?: RequirementsSessionMode;
  input?: string;
  now?: string;
  signal?: AbortSignal;
}

export interface SubmitRequirementsDescriptionOptions {
  input: string;
  now?: string;
  signal?: AbortSignal;
}

export interface SubmitRequirementsAnswerOptions {
  input: string;
  questionId?: string;
  now?: string;
  signal?: AbortSignal;
}

export interface RequirementsSessionTurnResult
  extends RequirementsAnalysisResult {
  session: RequirementsSession;
}

export interface SaveRequirementsSessionAnalysisResult {
  session: RequirementsSession;
  analysis: RequirementsAnalysis;
  saved: true;
  warnings: readonly string[];
}

export interface RequirementsSessionService {
  start(
    options?: StartRequirementsSessionOptions
  ): Promise<RequirementsSession>;
  resume(): Promise<RequirementsSession>;
  submitDescription(
    options: SubmitRequirementsDescriptionOptions
  ): Promise<RequirementsSessionTurnResult>;
  submitAnswer(
    options: SubmitRequirementsAnswerOptions
  ): Promise<RequirementsSessionTurnResult>;
  undo(now?: string): Promise<RequirementsSession>;
  saveCurrentAnalysis(): Promise<SaveRequirementsSessionAnalysisResult>;
  clear(): Promise<boolean>;
}

const timestamp = (now?: string): string => now ?? new Date().toISOString();

const saveSession = async (
  dependencies: RequirementsSessionDependencies,
  session: RequirementsSession
): Promise<RequirementsSession> => {
  let canonical: RequirementsSession;
  try {
    canonical = validateRequirementsSession(session);
  } catch (error) {
    throw new RequirementsApplicationError('INVALID_INPUT', { cause: error });
  }
  try {
    await dependencies.sessionRepository.save(canonical);
  } catch (error) {
    throw new RequirementsApplicationError('PERSISTENCE', { cause: error });
  }
  return canonical;
};

const loadSession = async (
  dependencies: RequirementsSessionDependencies
): Promise<RequirementsSession> => {
  await ensureRequirementsWorkspace(dependencies.workspaceRepository);
  try {
    const session = await dependencies.sessionRepository.load();
    if (session === null) {
      throw new RequirementsApplicationError('NOT_FOUND');
    }
    return validateRequirementsSession(session);
  } catch (error) {
    if (error instanceof RequirementsApplicationError) throw error;
    throw new RequirementsApplicationError('PERSISTENCE', { cause: error });
  }
};

export const startRequirementsSession = async (
  dependencies: RequirementsSessionDependencies,
  options: StartRequirementsSessionOptions = {}
): Promise<RequirementsSession> => {
  await ensureRequirementsWorkspace(dependencies.workspaceRepository);
  const mode = options.mode ?? 'AI_ALLOWED';
  if (mode !== 'AI_ALLOWED' && mode !== 'DETERMINISTIC') {
    throw new RequirementsApplicationError('INVALID_INPUT');
  }
  const now = timestamp(options.now);
  const session = await saveSession(dependencies, {
    schemaVersion: 1,
    id: createStableRequirementId('requirements-session', `${mode}:${now}`),
    mode,
    status: 'ACTIVE',
    turns: [],
    currentAnalysis: null,
    pendingQuestionIds: [],
    createdAt: now,
    updatedAt: now,
  });
  if (options.input === undefined) return session;
  const result = await submitRequirementsDescription(dependencies, {
    input: options.input,
    now,
    ...(options.signal === undefined ? {} : { signal: options.signal }),
  });
  return result.session;
};

export const resumeRequirementsSession = async (
  dependencies: RequirementsSessionDependencies
): Promise<RequirementsSession> => loadSession(dependencies);

const createTurn = (
  session: RequirementsSession,
  kind: RequirementsSessionTurn['kind'],
  input: string,
  analysis: RequirementsAnalysis,
  now: string,
  questionId?: string
): RequirementsSessionTurn => ({
  id: createStableRequirementId(
    'requirements-turn',
    `${session.id}:${session.turns.length}:${kind}:${questionId ?? ''}:${input}`
  ),
  kind,
  input,
  ...(questionId === undefined ? {} : { questionId }),
  analysis,
  createdAt: now,
});

const appendTurn = (
  session: RequirementsSession,
  turn: RequirementsSessionTurn
): RequirementsSession => ({
  schemaVersion: 1,
  id: session.id,
  mode: session.mode,
  status: turn.analysis.status === 'COMPLETE' ? 'COMPLETE' : 'ACTIVE',
  turns: [...session.turns, turn],
  currentAnalysis: turn.analysis,
  pendingQuestionIds: turn.analysis.clarificationQuestions.map(
    (question) => question.id
  ),
  createdAt: session.createdAt,
  updatedAt: turn.createdAt,
});

const analyzeTurn = async (
  dependencies: RequirementsSessionDependencies,
  session: RequirementsSession,
  input: string,
  now: string,
  signal?: AbortSignal
): Promise<RequirementsAnalysisResult> =>
  analyzeRequirements(dependencies, {
    input,
    deterministic: session.mode === 'DETERMINISTIC',
    save: false,
    now,
    ...(signal === undefined ? {} : { signal }),
  });

export const submitRequirementsDescription = async (
  dependencies: RequirementsSessionDependencies,
  options: SubmitRequirementsDescriptionOptions
): Promise<RequirementsSessionTurnResult> => {
  const session = await loadSession(dependencies);
  if (session.turns.length !== 0) {
    throw new RequirementsApplicationError('INVALID_INPUT');
  }
  const now = timestamp(options.now);
  const result = await analyzeTurn(
    dependencies,
    session,
    options.input,
    now,
    options.signal
  );
  const turn = createTurn(
    session,
    'DESCRIPTION',
    options.input,
    result.analysis,
    now
  );
  const updated = await saveSession(dependencies, appendTurn(session, turn));
  return { ...result, session: updated };
};

const appendAnswer = (
  originalInput: string,
  section: RequirementsSection,
  answer: string
): string => {
  const label = ANSWER_LABELS[section];
  const line = label === undefined ? answer : `${label}: ${answer}`;
  return `${originalInput.replace(/[\r\n]+$/u, '')}\n${line}`;
};

export const submitRequirementsAnswer = async (
  dependencies: RequirementsSessionDependencies,
  options: SubmitRequirementsAnswerOptions
): Promise<RequirementsSessionTurnResult> => {
  const session = await loadSession(dependencies);
  if (session.currentAnalysis === null || session.turns.length === 0) {
    throw new RequirementsApplicationError('INVALID_INPUT');
  }
  if (session.turns.length >= MAX_SESSION_TURNS) {
    throw new RequirementsApplicationError('INVALID_INPUT');
  }
  const questionId = options.questionId ?? session.pendingQuestionIds[0];
  if (questionId === undefined) {
    throw new RequirementsApplicationError('INVALID_INPUT');
  }
  const question = session.currentAnalysis.clarificationQuestions.find(
    (candidate) => candidate.id === questionId
  );
  if (question === undefined || !session.pendingQuestionIds.includes(questionId)) {
    throw new RequirementsApplicationError('INVALID_INPUT');
  }
  const now = timestamp(options.now);
  const combinedInput = appendAnswer(
    session.currentAnalysis.originalInput,
    question.section,
    options.input
  );
  const result = await analyzeTurn(
    dependencies,
    session,
    combinedInput,
    now,
    options.signal
  );
  const turn = createTurn(
    session,
    'ANSWER',
    options.input,
    result.analysis,
    now,
    questionId
  );
  const updated = await saveSession(dependencies, appendTurn(session, turn));
  return { ...result, session: updated };
};

export const undoRequirementsSessionTurn = async (
  dependencies: RequirementsSessionDependencies,
  now?: string
): Promise<RequirementsSession> => {
  const session = await loadSession(dependencies);
  if (session.turns.length === 0) {
    return saveSession(dependencies, {
      ...session,
      updatedAt: timestamp(now),
    });
  }
  const turns = session.turns.slice(0, -1);
  const currentAnalysis = turns.at(-1)?.analysis ?? null;
  return saveSession(dependencies, {
    schemaVersion: 1,
    id: session.id,
    mode: session.mode,
    status: currentAnalysis?.status === 'COMPLETE' ? 'COMPLETE' : 'ACTIVE',
    turns,
    currentAnalysis,
    pendingQuestionIds:
      currentAnalysis?.clarificationQuestions.map((question) => question.id) ??
      [],
    createdAt: session.createdAt,
    updatedAt: timestamp(now),
  });
};

export const saveRequirementsSessionAnalysis = async (
  dependencies: RequirementsSessionDependencies
): Promise<SaveRequirementsSessionAnalysisResult> => {
  const session = await loadSession(dependencies);
  if (session.currentAnalysis === null) {
    throw new RequirementsApplicationError('NOT_FOUND');
  }
  const warnings = await persistRequirementsAnalysis(
    dependencies,
    session.currentAnalysis
  );
  const updated = await saveSession(dependencies, {
    ...session,
    savedAnalysisId: session.currentAnalysis.id,
  });
  return {
    session: updated,
    analysis: session.currentAnalysis,
    saved: true,
    warnings,
  };
};

export const clearRequirementsSession = async (
  dependencies: RequirementsSessionDependencies
): Promise<boolean> => {
  await ensureRequirementsWorkspace(dependencies.workspaceRepository);
  try {
    return await dependencies.sessionRepository.clear();
  } catch (error) {
    throw new RequirementsApplicationError('PERSISTENCE', { cause: error });
  }
};

export const createRequirementsSessionService = (
  dependencies: RequirementsSessionDependencies
): RequirementsSessionService => ({
  start: (options) => startRequirementsSession(dependencies, options),
  resume: () => resumeRequirementsSession(dependencies),
  submitDescription: (options) =>
    submitRequirementsDescription(dependencies, options),
  submitAnswer: (options) => submitRequirementsAnswer(dependencies, options),
  undo: (now) => undoRequirementsSessionTurn(dependencies, now),
  saveCurrentAnalysis: () => saveRequirementsSessionAnalysis(dependencies),
  clear: () => clearRequirementsSession(dependencies),
});
