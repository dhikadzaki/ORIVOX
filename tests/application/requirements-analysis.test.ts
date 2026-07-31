import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  createRequirementsAiProvider,
  createRequirementsService,
  parseRequirementsAiCandidate,
  convertRequirementsAiCandidate,
  buildRequirementsAiRequest,
} from '../../src/application/requirements/index.js';
import { analyzeRequirementsDeterministically, mergeValidatedAiSuggestions } from '../../src/core/requirements/index.js';
import {
  createRequirementsSessionService,
} from '../../src/application/requirements/requirements-session.js';
import type { RequirementsSessionDependencies } from '../../src/application/requirements/requirements-session.js';
import { RequirementsApplicationError } from '../../src/application/requirements/requirements-service.js';
import type { RequirementsAnalysisRepository } from '../../src/application/ports/requirements-analysis-repository.js';
import type { RequirementsSessionRepository } from '../../src/application/ports/requirements-session-repository.js';
import type { WorkspaceRepository } from '../../src/application/ports/workspace-repository.js';
import type { Memory, MemoryEntry, MemoryQuery } from '../../src/core/brain/index.js';
import type { Workspace } from '../../src/core/knowledge/workspace.js';
import type {
  RequirementsAnalysis,
  RequirementsSession,
} from '../../src/core/requirements/index.js';
import {
  ProviderError,
  type ReasoningProvider,
  type ReasoningRequest,
  type ReasoningResponse,
} from '../../src/core/reasoning/engine.js';

const NOW = '2026-07-27T10:00:00.000Z';
const TURN_ONE = '2026-07-27T10:01:00.000Z';
const TURN_TWO = '2026-07-27T10:02:00.000Z';
const TURN_THREE = '2026-07-27T10:03:00.000Z';

const COMPLETE_INPUT = [
  'Project Goal: Build an online banking system',
  'Problem Statement: Customers cannot transfer funds digitally',
  'Stakeholders: Customers, Operations',
  'Actors: Customers',
  'Functional Requirement: Customers must transfer funds',
  'Non-Functional Requirement: Availability must be 99.9 percent',
  'Constraint: Use PostgreSQL',
].join('\n');

const SPARSE_INPUT = 'Requirements analysis for a secure API.';

const INITIALIZED_WORKSPACE: Workspace = {
  name: 'workspace-private-canary',
  version: '0.1.0',
  path: '/workspace/private-canary',
  initialized: true,
  createdAt: NOW,
  updatedAt: NOW,
};

const createWorkspaceRepository = (
  workspace: Workspace | null = INITIALIZED_WORKSPACE
): WorkspaceRepository => ({
  exists: async () => workspace !== null,
  load: async () => (workspace === null ? null : structuredClone(workspace)),
  save: async () => undefined,
  initialize: async () => structuredClone(INITIALIZED_WORKSPACE),
  summarize: async () => ({
    initialized: workspace?.initialized ?? false,
    path: workspace?.path ?? '/workspace',
    name: workspace?.name ?? null,
    exists: workspace !== null,
  }),
});

class AnalysisRepositoryFake implements RequirementsAnalysisRepository {
  analysis: RequirementsAnalysis | null = null;
  saveCalls = 0;
  clearCalls = 0;

  async load(): Promise<RequirementsAnalysis | null> {
    return this.analysis === null ? null : structuredClone(this.analysis);
  }

  async save(analysis: RequirementsAnalysis): Promise<void> {
    this.saveCalls += 1;
    this.analysis = structuredClone(analysis);
  }

  async clear(): Promise<boolean> {
    this.clearCalls += 1;
    const existed = this.analysis !== null;
    this.analysis = null;
    return existed;
  }
}

class SessionRepositoryFake implements RequirementsSessionRepository {
  session: RequirementsSession | null = null;
  saveCalls = 0;
  clearCalls = 0;

  async load(): Promise<RequirementsSession | null> {
    return this.session === null ? null : structuredClone(this.session);
  }

  async save(session: RequirementsSession): Promise<void> {
    this.saveCalls += 1;
    this.session = structuredClone(session);
  }

  async clear(): Promise<boolean> {
    this.clearCalls += 1;
    const existed = this.session !== null;
    this.session = null;
    return existed;
  }
}

class MemoryFake implements Memory {
  entries: MemoryEntry[] = [];
  clearCalls = 0;

  store(entry: MemoryEntry): void {
    this.entries = [
      ...this.entries.filter((candidate) => candidate.id !== entry.id),
      structuredClone(entry),
    ];
  }

  retrieve(query: MemoryQuery): MemoryEntry[] {
    return this.entries
      .filter(
        (entry) => query.category === undefined || entry.category === query.category
      )
      .slice(0, query.limit ?? this.entries.length)
      .map((entry) => structuredClone(entry));
  }

  getById(id: string): MemoryEntry | undefined {
    const entry = this.entries.find((candidate) => candidate.id === id);
    return entry === undefined ? undefined : structuredClone(entry);
  }

  getAll(): MemoryEntry[] {
    return this.entries.map((entry) => structuredClone(entry));
  }

  hasContent(content: string): boolean {
    return this.entries.some((entry) => entry.content === content);
  }

  clear(): void {
    this.clearCalls += 1;
    this.entries = [];
  }
}

const providerFake = (
  behavior: (request: ReasoningRequest) => Promise<ReasoningResponse>,
  name = 'test-ai'
) => {
  const requests: ReasoningRequest[] = [];
  const provider: ReasoningProvider = {
    name,
    isAvailable: () => true,
    analyze: async (request) => {
      requests.push(structuredClone(request));
      return behavior(request);
    },
  };
  return { provider, requests };
};

const jsonProvider = (candidate: Record<string, unknown>) =>
  providerFake(async () => ({
    result: JSON.stringify(candidate),
    provider: 'untrusted-provider-value',
    model: 'private-model-canary',
    usage: { totalTokens: 42 },
    meta: { privateMetadata: 'provider-meta-canary' },
  }));

const noopProvider = (): ReasoningProvider => ({
  name: 'noop',
  isAvailable: () => false,
  analyze: async () => {
    throw new Error('noop must not be called');
  },
});

const serviceDependencies = (provider: ReasoningProvider = noopProvider()) => {
  const analysisRepository = new AnalysisRepositoryFake();
  const memory = new MemoryFake();
  return {
    dependencies: {
      workspaceRepository: createWorkspaceRepository(),
      analysisRepository,
      provider,
      memory,
    },
    analysisRepository,
    memory,
  };
};

const sessionDependencies = (
  provider: ReasoningProvider = noopProvider()
): {
  dependencies: RequirementsSessionDependencies;
  analysisRepository: AnalysisRepositoryFake;
  sessionRepository: SessionRepositoryFake;
  memory: MemoryFake;
} => {
  const analysisRepository = new AnalysisRepositoryFake();
  const sessionRepository = new SessionRepositoryFake();
  const memory = new MemoryFake();
  return {
    dependencies: {
      workspaceRepository: createWorkspaceRepository(),
      analysisRepository,
      sessionRepository,
      provider,
      memory,
    },
    analysisRepository,
    sessionRepository,
    memory,
  };
};

const hasApplicationCode = (error: unknown, code: string): boolean =>
  error instanceof RequirementsApplicationError && error.code === code;

describe('requirements application service', () => {
  it('runs deterministically without calling the provider', async () => {
    const ai = jsonProvider({ risks: ['Provider should not run'] });
    const { dependencies, analysisRepository } = serviceDependencies(ai.provider);
    const service = createRequirementsService(dependencies);

    const result = await service.analyzeRequirements({
      input: COMPLETE_INPUT,
      deterministic: true,
      now: NOW,
    });

    assert.equal(result.analysis.mode, 'DETERMINISTIC');
    assert.equal(result.saved, true);
    assert.equal(ai.requests.length, 0);
    assert.equal(analysisRepository.saveCalls, 1);
  });

  it('merges successful AI candidates only as unconfirmed suggestions', async () => {
    const ai = jsonProvider({
      actors: ['Auditor'],
      functionalRequirements: ['Auditors should review transfers'],
      risks: ['Settlement delays'],
    });
    const { dependencies } = serviceDependencies(ai.provider);

    const result = await createRequirementsService(dependencies).analyzeRequirements({
      input: SPARSE_INPUT,
      save: false,
      now: NOW,
    });

    assert.equal(result.analysis.mode, 'AI_ENRICHED');
    const suggestion = result.analysis.actors.find(
      (actor) => actor.value === 'Auditor'
    );
    assert.equal(suggestion?.provenance.kind, 'AI_SUGGESTION');
    assert.equal(suggestion?.provenance.confirmation, 'UNCONFIRMED');
    assert.equal(suggestion?.provenance.provider, 'test-ai');
    assert.deepEqual(suggestion?.provenance.evidence, []);
    assert((suggestion?.confidence ?? 1) <= 0.6);
    assert.deepEqual(result.analysis.functionalRequirements[0]?.actorRefs, []);
  });

  it('turns malformed successful output into an INVALID_RESPONSE fallback', async () => {
    const malformed = providerFake(async () => ({
      result: '```json\n{"actors":["Operator"]}\n```',
      provider: 'test-ai',
      meta: {},
    }));
    const { dependencies } = serviceDependencies(malformed.provider);

    const result = await createRequirementsService(dependencies).analyzeRequirements({
      input: SPARSE_INPUT,
      save: false,
      now: NOW,
    });

    assert.equal(result.analysis.mode, 'DETERMINISTIC_FALLBACK');
    assert.equal(result.analysis.provenanceSummary.byKind.AI_SUGGESTION, 0);
    assert.match(result.warnings[0] ?? '', /INVALID_RESPONSE/);
  });

  it('returns a fresh deterministic fallback on provider failure', async () => {
    const failing = providerFake(async () => {
      throw new ProviderError({
        code: 'RATE_LIMITED',
        provider: 'test-ai',
        message: 'private upstream detail',
        retryable: true,
      });
    });
    const { dependencies } = serviceDependencies(failing.provider);

    const result = await createRequirementsService(dependencies).analyzeRequirements({
      input: SPARSE_INPUT,
      save: false,
      now: NOW,
    });

    assert.equal(result.analysis.mode, 'DETERMINISTIC_FALLBACK');
    assert.match(result.warnings[0] ?? '', /RATE_LIMITED/);
    assert.equal(result.warnings.join(' ').includes('private upstream detail'), false);
  });

  it('skips both provider and persistence for out-of-scope input', async () => {
    const ai = jsonProvider({ projectGoal: 'Write more poetry' });
    const { dependencies, analysisRepository, memory } = serviceDependencies(
      ai.provider
    );

    const result = await createRequirementsService(dependencies).analyzeRequirements({
      input: 'Write a romantic poem and a song.',
      now: NOW,
    });

    assert.equal(result.analysis.status, 'OUT_OF_SCOPE');
    assert.equal(result.saved, false);
    assert.equal(ai.requests.length, 0);
    assert.equal(analysisRepository.saveCalls, 0);
    assert.equal(memory.entries.length, 0);
  });

  it('honors no-save without writing analysis or memory', async () => {
    const ai = jsonProvider({ risks: ['AI private no-save candidate'] });
    const { dependencies, analysisRepository, memory } = serviceDependencies(
      ai.provider
    );

    const result = await createRequirementsService(dependencies).analyzeRequirements({
      input: COMPLETE_INPUT,
      save: false,
      now: NOW,
    });

    assert.equal(result.saved, false);
    assert.equal(analysisRepository.saveCalls, 0);
    assert.equal(memory.entries.length, 0);
  });

  it('stores concise confirmed project memory only after a successful save', async () => {
    const aiText = 'AI PRIVATE RAW CANDIDATE';
    const ai = jsonProvider({ risks: [aiText] });
    const { dependencies, memory } = serviceDependencies(ai.provider);

    const result = await createRequirementsService(dependencies).analyzeRequirements({
      input: COMPLETE_INPUT,
      now: NOW,
    });

    assert.equal(result.saved, true);
    assert.equal(memory.entries.length, 1);
    const entry = memory.entries[0];
    assert.equal(entry?.category, 'project');
    assert.equal(entry?.content.includes(COMPLETE_INPUT), false);
    assert.equal(entry?.content.includes(aiText), false);
    assert.match(entry?.content ?? '', /Build an online banking system/);
    assert.match(entry?.content ?? '', /"status":"COMPLETE"/);
  });

  it('shows, lists questions, exports, and clears the canonical aggregate', async () => {
    const { dependencies, analysisRepository, memory } = serviceDependencies();
    const service = createRequirementsService(dependencies);
    const analyzed = await service.analyzeRequirements({
      input: SPARSE_INPUT,
      deterministic: true,
      now: NOW,
    });

    assert.deepEqual(await service.showRequirements(), analyzed.analysis);
    const questions = await service.getRequirementsQuestions();
    assert(questions.length > 0);
    assert.deepEqual(
      questions,
      analyzed.analysis.clarificationQuestions
    );
    assert.equal(
      JSON.parse(await service.exportRequirements('json')).id,
      analyzed.analysis.id
    );
    assert.match(await service.exportRequirements('markdown'), /^# Requirements/u);
    assert.equal(await service.clearRequirements(), true);
    assert.equal(analysisRepository.clearCalls, 1);
    assert.equal(memory.clearCalls, 0);
  });

  it('requires an initialized workspace', async () => {
    const analysisRepository = new AnalysisRepositoryFake();
    const service = createRequirementsService({
      workspaceRepository: createWorkspaceRepository(null),
      analysisRepository,
      provider: noopProvider(),
    });

    await assert.rejects(
      service.analyzeRequirements({ input: COMPLETE_INPUT, now: NOW }),
      (error) => hasApplicationCode(error, 'WORKSPACE_NOT_INITIALIZED')
    );
    assert.equal(analysisRepository.saveCalls, 0);
  });

  it('uses a data-minimal fixed prompt and strips accepted provider metadata', async () => {
    const memoryCanary = 'MEMORY_PRIVATE_CANARY';
    const environmentCanary = 'ENVIRONMENT_PRIVATE_CANARY';
    const ai = jsonProvider({ actors: ['Operator'] });
    const { dependencies, memory } = serviceDependencies(ai.provider);
    memory.store({
      id: 'memory-canary',
      category: 'project',
      content: memoryCanary,
      tags: [environmentCanary],
      createdAt: NOW,
    });

    await createRequirementsService(dependencies).analyzeRequirements({
      input: SPARSE_INPUT,
      save: false,
      now: NOW,
    });

    assert.equal(ai.requests.length, 1);
    const request = ai.requests[0];
    const context = JSON.parse(request?.context ?? '{}') as Record<
      string,
      unknown
    >;
    assert.deepEqual(Object.keys(context).sort(), [
      'deterministicSummary',
      'originalInput',
    ]);
    assert.equal(context.originalInput, SPARSE_INPUT);
    const serializedPrompt = `${request?.task ?? ''}\n${request?.context ?? ''}`;
    assert.equal(serializedPrompt.includes(INITIALIZED_WORKSPACE.name), false);
    assert.equal(serializedPrompt.includes(INITIALIZED_WORKSPACE.path), false);
    assert.equal(serializedPrompt.includes(memoryCanary), false);
    assert.equal(serializedPrompt.includes(environmentCanary), false);
    assert.equal(serializedPrompt.includes('private-model-canary'), false);
    assert.match(request?.task ?? '', /exactly one JSON object/);

    const wrapped = createRequirementsAiProvider(ai.provider);
    const accepted = await wrapped.analyze({ task: 'fixed', context: '{}' });
    assert.deepEqual(accepted, {
      result: JSON.stringify({ actors: ['Operator'] }),
      provider: 'test-ai',
      meta: {},
    });
  });
});

describe('AI candidate parsing and conversion', () => {
  it('parses a valid AI candidate with all fields', () => {
    const candidate = parseRequirementsAiCandidate(
      JSON.stringify({
        projectGoal: 'Build a system',
        stakeholders: ['Team A', 'Team B'],
        actors: ['User'],
        functionalRequirements: ['User must login'],
        risks: ['Data loss'],
      }),
      'test-ai'
    );
    assert.equal(candidate.projectGoal, 'Build a system');
    assert.deepEqual(candidate.stakeholders, ['Team A', 'Team B']);
    assert.deepEqual(candidate.actors, ['User']);
  });

  it('converts null project goal to null suggestion', () => {
    const candidate = parseRequirementsAiCandidate(
      JSON.stringify({ projectGoal: null }),
      'test-ai'
    );
    assert.equal(candidate.projectGoal, null);
    const suggestions = convertRequirementsAiCandidate(candidate, 'test-ai');
    assert.equal(suggestions.projectGoal, null);
  });

  it('rejects oversized candidate response', () => {
    assert.throws(() => {
      parseRequirementsAiCandidate('a'.repeat(70000), 'test-ai');
    });
  });

  it('builds a request with signal passthrough', () => {
    const analysis = analyzeRequirementsDeterministically(
      'Design an API.',
      { now: '2026-07-27T12:00:00.000Z' }
    );
    const controller = new AbortController();
    const request = buildRequirementsAiRequest(
      'Design an API.',
      analysis,
      controller.signal
    );
    assert.equal(request.signal, controller.signal);
  });

  it('returns deterministic summary counts and question sections', () => {
    const analysis = analyzeRequirementsDeterministically(
      'Goal: Build auth.\nActor: User\nFR: Login.',
      { now: '2026-07-27T12:00:00.000Z' }
    );
    const request = buildRequirementsAiRequest('test', analysis);
    const context = JSON.parse(request.context);
    assert.ok(context.deterministicSummary);
    assert.ok(context.deterministicSummary.counts);
    assert.ok(context.deterministicSummary.questionSections);
  });

  it('parses candidate with questions and converts with provider model', () => {
    const candidate = parseRequirementsAiCandidate(
      JSON.stringify({
        functionalRequirements: ['System must log'],
        clarificationQuestions: [
          { value: 'Which database?', required: true, section: 'constraints' },
        ],
      }),
      'test-ai'
    );
    assert.deepEqual(candidate.functionalRequirements, ['System must log']);
    assert.equal(candidate.clarificationQuestions?.length, 1);
    assert.equal(candidate.clarificationQuestions![0].value, 'Which database?');

    const suggestions = convertRequirementsAiCandidate(candidate, 'test-ai', 'gpt-4');
    const fr = suggestions.functionalRequirements ?? [];
    const q = suggestions.clarificationQuestions ?? [];
    assert.equal(fr.length, 1);
    assert.equal(fr[0].provenance.provider, 'test-ai');
    assert.equal(fr[0].provenance.model, 'gpt-4');
    assert.equal(q.length, 1);

    // Verify AI mode is set when suggestions used
    const base = analyzeRequirementsDeterministically(
      'Design a system.',
      { now: '2026-07-27T12:00:00.000Z' }
    );
    const merged = mergeValidatedAiSuggestions(base, suggestions, { now: '2026-07-27T12:00:00.000Z' });
    assert.equal(merged.mode, 'AI_ENRICHED');
  });
});

describe('requirements AI provider wrapper', () => {
  it('forwards provider name, model, availability, and health check', async () => {
    const innerProvider: ReasoningProvider = {
      name: 'gpt-test',
      model: 'gpt-4',
      isAvailable: () => true,
      healthCheck: async () => ({
        available: true,
        message: 'healthy',
        model: 'gpt-4',
      }),
      analyze: async () => ({
        result: JSON.stringify({ actors: ['Bot'] }),
        provider: 'gpt-test',
        meta: {},
      }),
    };

    const wrapped = createRequirementsAiProvider(innerProvider);
    assert.equal(wrapped.name, 'gpt-test');
    assert.equal(wrapped.model, 'gpt-4');
    assert.equal(wrapped.isAvailable(), true);
    const health = await wrapped.healthCheck?.();
    assert.equal(health?.available, true);
    assert.equal(health?.model, 'gpt-4');

    const response = await wrapped.analyze({ task: 'test', context: '' });
    const parsed = JSON.parse(response.result);
    assert.deepEqual(parsed.actors, ['Bot']);
    assert.equal(response.provider, 'gpt-test');
    assert.deepEqual(response.meta, {});
  });

  it('passes through healthCheck to testConnection', async () => {
    const innerProvider: ReasoningProvider = {
      name: 'test-ai',
      isAvailable: () => true,
      analyze: async () => ({
        result: JSON.stringify({ actors: ['Bot'] }),
        provider: 'test-ai',
        meta: {},
      }),
    };
    const wrapped = createRequirementsAiProvider(innerProvider);
    assert.equal(wrapped.testConnection, undefined);
  });
});

describe('requirements analysis sessions', () => {
  it('creates and resumes a validated empty session', async () => {
    const { dependencies, sessionRepository } = sessionDependencies();
    const service = createRequirementsSessionService(dependencies);

    const created = await service.start({ mode: 'AI_ALLOWED', now: NOW });
    const resumed = await service.resume();

    assert.equal(created.schemaVersion, 1);
    assert.equal(created.mode, 'AI_ALLOWED');
    assert.equal(created.status, 'ACTIVE');
    assert.deepEqual(created.turns, []);
    assert.deepEqual(resumed, created);
    assert.equal(sessionRepository.saveCalls, 1);
  });

  it('labels answers so they resolve the selected deterministic gap', async () => {
    const { dependencies } = sessionDependencies();
    const service = createRequirementsSessionService(dependencies);
    await service.start({ mode: 'DETERMINISTIC', now: NOW });
    const initial = await service.submitDescription({
      input: SPARSE_INPUT,
      now: TURN_ONE,
    });
    const goalQuestion = initial.analysis.clarificationQuestions.find(
      (question) => question.section === 'projectGoal'
    );
    assert(goalQuestion !== undefined);

    const answered = await service.submitAnswer({
      input: 'Enable secure account transfers',
      questionId: goalQuestion.id,
      now: TURN_TWO,
    });

    assert.equal(
      answered.analysis.projectGoal?.value,
      'Enable secure account transfers'
    );
    assert.equal(
      answered.analysis.projectGoal?.provenance.confirmation,
      'CONFIRMED'
    );
    assert.equal(
      answered.analysis.clarificationQuestions.some(
        (question) => question.section === 'projectGoal'
      ),
      false
    );
    assert.match(
      answered.analysis.originalInput,
      /Project Goal: Enable secure account transfers/u
    );
  });

  it('persists exact turn history and latest analysis snapshots', async () => {
    const { dependencies, sessionRepository } = sessionDependencies();
    const service = createRequirementsSessionService(dependencies);
    await service.start({ mode: 'DETERMINISTIC', now: NOW });
    const initial = await service.submitDescription({
      input: SPARSE_INPUT,
      now: TURN_ONE,
    });
    const question = initial.analysis.clarificationQuestions.find(
      (candidate) => candidate.section === 'stakeholders'
    );
    assert(question !== undefined);
    const answered = await service.submitAnswer({
      input: 'Customers and support staff',
      questionId: question.id,
      now: TURN_TWO,
    });

    assert.equal(answered.session.turns.length, 2);
    assert.equal(answered.session.turns[0]?.kind, 'DESCRIPTION');
    assert.equal(answered.session.turns[0]?.input, SPARSE_INPUT);
    assert.equal(answered.session.turns[1]?.kind, 'ANSWER');
    assert.equal(answered.session.turns[1]?.input, 'Customers and support staff');
    assert.equal(answered.session.turns[1]?.questionId, question.id);
    assert.deepEqual(
      answered.session.currentAnalysis,
      answered.session.turns[1]?.analysis
    );
    assert.deepEqual(sessionRepository.session, answered.session);
    assert.equal(sessionRepository.saveCalls, 3);
  });

  it('undoes the last turn and restores the preceding analysis snapshot', async () => {
    const { dependencies } = sessionDependencies();
    const service = createRequirementsSessionService(dependencies);
    await service.start({ mode: 'DETERMINISTIC', now: NOW });
    const initial = await service.submitDescription({
      input: SPARSE_INPUT,
      now: TURN_ONE,
    });
    await service.submitAnswer({
      input: 'Customers',
      questionId: initial.analysis.clarificationQuestions.find(
        (question) => question.section === 'stakeholders'
      )?.id,
      now: TURN_TWO,
    });

    const undone = await service.undo(TURN_THREE);

    assert.equal(undone.turns.length, 1);
    assert.deepEqual(undone.currentAnalysis, initial.analysis);
    assert.deepEqual(
      undone.pendingQuestionIds,
      initial.analysis.clarificationQuestions.map((question) => question.id)
    );
    assert.equal(undone.savedAnalysisId, undefined);
  });

  it('saves the current session analysis as the authoritative aggregate', async () => {
    const { dependencies, analysisRepository, sessionRepository } =
      sessionDependencies();
    const service = createRequirementsSessionService(dependencies);
    await service.start({ mode: 'DETERMINISTIC', now: NOW });
    const turn = await service.submitDescription({
      input: COMPLETE_INPUT,
      now: TURN_ONE,
    });

    const saved = await service.saveCurrentAnalysis();

    assert.equal(saved.saved, true);
    assert.deepEqual(analysisRepository.analysis, turn.analysis);
    assert.equal(saved.session.savedAnalysisId, turn.analysis.id);
    assert.equal(sessionRepository.session?.savedAnalysisId, turn.analysis.id);
  });

  it('never calls the provider in a deterministic session', async () => {
    const ai = jsonProvider({ actors: ['AI actor'] });
    const { dependencies } = sessionDependencies(ai.provider);
    const service = createRequirementsSessionService(dependencies);
    await service.start({ mode: 'DETERMINISTIC', now: NOW });
    const result = await service.submitDescription({
      input: SPARSE_INPUT,
      now: TURN_ONE,
    });

    assert.equal(ai.requests.length, 0);
    assert.equal(result.analysis.mode, 'DETERMINISTIC');
  });

  it('clears only session persistence and never clears Memory', async () => {
    const { dependencies, analysisRepository, sessionRepository, memory } =
      sessionDependencies();
    const service = createRequirementsSessionService(dependencies);
    analysisRepository.analysis = null;
    memory.store({
      id: 'preserved-memory',
      category: 'project',
      content: 'preserve me',
      tags: [],
      createdAt: NOW,
    });
    await service.start({ now: NOW });

    assert.equal(await service.clear(), true);
    assert.equal(sessionRepository.clearCalls, 1);
    assert.equal(analysisRepository.clearCalls, 0);
    assert.equal(memory.clearCalls, 0);
    assert.equal(memory.entries.length, 1);
  });
});
