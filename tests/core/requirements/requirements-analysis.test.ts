import assert from 'node:assert';
import { describe, it } from 'node:test';

import {
  RequirementsValidationError,
  analyzeRequirementsDeterministically,
  createStableRequirementId,
  mergeValidatedAiSuggestions,
  validateRequirementsAnalysis,
  validateRequirementsSession,
} from '../../../src/core/requirements/index.js';
import type {
  AnalysisItem,
  RequirementItem,
  RequirementsAnalysis,
  RequirementsSession,
} from '../../../src/core/requirements/index.js';

const NOW = '2026-07-27T12:00:00.000Z';

const completeInput = [
  'Project goal: Design an order management API architecture.',
  'Problem: Manual order processing is too slow.',
  'Stakeholders: Operations team, Customers',
  'Actors: Customer, Administrator',
  'FR: Customer must create an Order.',
  'NFR: Availability must be 99.9%.',
  'Business rule: Only an Administrator may cancel an Order.',
  'Constraint: Use Node.js and PostgreSQL.',
  'Assumption: Existing customer records are available.',
  'Entities: Order, Customer record',
  'Bounded context: Order management',
  'Domain event: OrderCreated',
  'Risk: The legacy customer feed may be delayed.',
].join('\n');

const analyze = (input: string): RequirementsAnalysis =>
  analyzeRequirementsDeterministically(input, { now: NOW });

const requireProjectGoal = (analysis: RequirementsAnalysis): AnalysisItem => {
  assert(analysis.projectGoal);
  return analysis.projectGoal;
};

const createSession = (
  analysis = analyze('Design a REST API architecture.')
): RequirementsSession => ({
  schemaVersion: 1,
  id: createStableRequirementId('requirements-session', analysis.id),
  mode: 'DETERMINISTIC',
  status: 'ACTIVE',
  turns: [
    {
      id: createStableRequirementId(
        'requirements-turn',
        `description:${analysis.id}`
      ),
      kind: 'DESCRIPTION',
      input: analysis.originalInput,
      analysis: structuredClone(analysis),
      createdAt: NOW,
    },
  ],
  currentAnalysis: structuredClone(analysis),
  pendingQuestionIds: analysis.clarificationQuestions.map(
    (question) => question.id
  ),
  createdAt: NOW,
  updatedAt: NOW,
});

describe('requirements analysis core domain', () => {
  it('extracts explicit requirements with evidence and user provenance', () => {
    const analysis = analyze(completeInput);
    const functionalRequirement = analysis.functionalRequirements[0];
    const actor = analysis.actors.find((item) => item.value === 'Customer');
    const entity = analysis.entities.find((item) => item.value === 'Order');

    assert.strictEqual(
      requireProjectGoal(analysis).value,
      'Design an order management API architecture.'
    );
    assert.strictEqual(analysis.problemStatement?.value, 'Manual order processing is too slow.');
    assert(functionalRequirement);
    assert(actor);
    assert(entity);
    assert.strictEqual(functionalRequirement.modality, 'MUST');
    assert.deepStrictEqual(functionalRequirement.actorRefs, [actor.id]);
    assert.deepStrictEqual(functionalRequirement.entityRefs, [entity.id]);
    assert.strictEqual(analysis.status, 'COMPLETE');

    const explicitItems = [
      requireProjectGoal(analysis),
      ...analysis.stakeholders,
      ...analysis.actors,
      ...analysis.functionalRequirements,
      ...analysis.nonFunctionalRequirements,
      ...analysis.businessRules,
      ...analysis.constraints,
      ...analysis.assumptions,
      ...analysis.entities,
      ...analysis.boundedContexts,
      ...analysis.domainEvents,
      ...analysis.risks,
    ];
    for (const item of explicitItems) {
      assert.strictEqual(item.provenance.kind, 'USER_EXPLICIT');
      assert.strictEqual(item.provenance.confirmation, 'CONFIRMED');
      assert(item.provenance.evidence.length > 0);
      for (const evidence of item.provenance.evidence) {
        assert.strictEqual(
          analysis.originalInput.slice(evidence.startOffset, evidence.endOffset),
          evidence.quote
        );
      }
    }
  });

  it('does not invent unstated facts', () => {
    const input = 'Design a software architecture.';
    const analysis = analyze(input);

    assert.strictEqual(analysis.originalInput, input);
    assert.strictEqual(requireProjectGoal(analysis).value, input);
    assert.deepStrictEqual(analysis.actors, []);
    assert.deepStrictEqual(analysis.stakeholders, []);
    assert.deepStrictEqual(analysis.functionalRequirements, []);
    assert.deepStrictEqual(analysis.nonFunctionalRequirements, []);
    assert.deepStrictEqual(analysis.constraints, []);
    assert.deepStrictEqual(analysis.entities, []);
    assert.deepStrictEqual(analysis.domainEvents, []);
  });

  it('returns stable output when input and time are fixed', () => {
    const first = analyze(completeInput);
    const second = analyze(completeInput);
    const later = analyzeRequirementsDeterministically(completeInput, {
      now: '2026-07-28T12:00:00.000Z',
    });

    assert.deepStrictEqual(first, second);
    assert.strictEqual(first.schemaVersion, 1);
    assert.strictEqual(first.id, second.id);
    assert.strictEqual(first.id, later.id);
    assert.notStrictEqual(first.updatedAt, later.updatedAt);
    assert.match(first.id, /^requirements-analysis-[a-f0-9]{16}$/u);
    assert.notStrictEqual(
      first.id,
      analyze('Design a different API architecture.').id
    );
  });

  it('rejects empty and oversized input', () => {
    for (const input of ['', ' \n\t']) {
      assert.throws(
        () => analyze(input),
        (error: unknown) => error instanceof RequirementsValidationError
      );
    }
    assert.throws(
      () => analyze('é'.repeat(16_385)),
      (error: unknown) => error instanceof RequirementsValidationError
    );
  });

  it('returns a valid OUT_OF_SCOPE aggregate without extracting facts', () => {
    const input = 'Write me a romantic poem about love.';
    const analysis = analyze(input);

    assert.strictEqual(analysis.status, 'OUT_OF_SCOPE');
    assert.strictEqual(analysis.scopeEvaluation.classification, 'UNSUPPORTED');
    assert.strictEqual(analysis.projectGoal, null);
    assert.deepStrictEqual(analysis.functionalRequirements, []);
    assert.deepStrictEqual(analysis.clarificationQuestions, []);
    assert.deepStrictEqual(validateRequirementsAnalysis(analysis), analysis);
  });

  it('merges exact normalized duplicates and retains all evidence', () => {
    const analysis = analyze(
      [
        'Goal: Design an API architecture.',
        'Actor: User',
        'FR: The system must expose an API.',
        'FR: The system must expose an API.',
      ].join('\n')
    );

    assert.strictEqual(analysis.functionalRequirements.length, 1);
    assert.strictEqual(
      analysis.functionalRequirements[0]?.provenance.evidence.length,
      2
    );
    assert.notStrictEqual(
      analysis.functionalRequirements[0]?.provenance.evidence[0]?.startOffset,
      analysis.functionalRequirements[0]?.provenance.evidence[1]?.startOffset
    );
  });

  it('recognizes canonical quality and technology vocabulary', () => {
    const analysis = analyze(
      [
        'Design a REST API architecture.',
        'Security must be a quality requirement.',
        'Use Node.js with PostgreSQL.',
      ].join('\n')
    );

    assert(
      analysis.nonFunctionalRequirements.some((item) =>
        item.value.includes('Security')
      )
    );
    assert(
      analysis.constraints.some(
        (item) => item.value.includes('Node.js') && item.value.includes('PostgreSQL')
      )
    );
  });

  it('derives stable required and optional questions and status', () => {
    const sparse = analyze('Design a REST API architecture.');
    const partial = analyze(
      [
        'Goal: Design an API architecture.',
        'Actor: User',
        'FR: User must submit requests.',
      ].join('\n')
    );

    assert.strictEqual(sparse.status, 'NEEDS_CLARIFICATION');
    assert(
      sparse.clarificationQuestions.some((question) => question.required)
    );
    assert(
      sparse.clarificationQuestions.some((question) => !question.required)
    );
    assert.strictEqual(partial.status, 'PARTIAL');
    assert(
      partial.clarificationQuestions.every((question) => !question.required)
    );
    assert.deepStrictEqual(
      partial.clarificationQuestions,
      analyze(partial.originalInput).clarificationQuestions
    );
    assert.strictEqual(analyze(completeInput).status, 'COMPLETE');
  });

  it('strictly validates shape, references, IDs, timestamps, cycles, and clones output', () => {
    const analysis = analyze(completeInput);
    const clone = validateRequirementsAnalysis(analysis);

    assert.deepStrictEqual(clone, analysis);
    assert.notStrictEqual(clone, analysis);
    assert.notStrictEqual(clone.actors, analysis.actors);

    const unknownField = structuredClone(analysis) as RequirementsAnalysis & {
      unexpected?: boolean;
    };
    unknownField.unexpected = true;
    assert.throws(() => validateRequirementsAnalysis(unknownField), RequirementsValidationError);

    const invalidSchema = structuredClone(analysis) as unknown as {
      schemaVersion: number;
    };
    invalidSchema.schemaVersion = 2;
    assert.throws(
      () => validateRequirementsAnalysis(invalidSchema),
      RequirementsValidationError
    );

    const invalidAggregateId = structuredClone(analysis);
    invalidAggregateId.id = createStableRequirementId(
      'requirements-analysis',
      'different contents'
    );
    assert.throws(
      () => validateRequirementsAnalysis(invalidAggregateId),
      RequirementsValidationError
    );

    const legacyQuestions = structuredClone(analysis) as unknown as Record<
      string,
      unknown
    >;
    legacyQuestions.questions = legacyQuestions.clarificationQuestions;
    delete legacyQuestions.clarificationQuestions;
    assert.throws(
      () => validateRequirementsAnalysis(legacyQuestions),
      RequirementsValidationError
    );

    const invalidReference = structuredClone(analysis);
    const requirement = invalidReference.functionalRequirements[0];
    assert(requirement);
    requirement.actorRefs = ['actor-does-not-exist'];
    assert.throws(
      () => validateRequirementsAnalysis(invalidReference),
      RequirementsValidationError
    );

    const invalidId = structuredClone(analysis);
    const actor = invalidId.actors[0];
    assert(actor);
    actor.id = 'INVALID ID';
    assert.throws(() => validateRequirementsAnalysis(invalidId), RequirementsValidationError);

    const invalidTimestamp = structuredClone(analysis);
    invalidTimestamp.updatedAt = 'yesterday';
    assert.throws(
      () => validateRequirementsAnalysis(invalidTimestamp),
      RequirementsValidationError
    );

    const invalidConfidence = structuredClone(analysis);
    const goal = requireProjectGoal(invalidConfidence);
    goal.confidence = 1.01;
    assert.throws(
      () => validateRequirementsAnalysis(invalidConfidence),
      RequirementsValidationError
    );

    const invalidMode = structuredClone(analysis) as unknown as { mode: string };
    invalidMode.mode = 'AUTOMATIC';
    assert.throws(
      () => validateRequirementsAnalysis(invalidMode),
      RequirementsValidationError
    );

    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    assert.throws(() => validateRequirementsAnalysis(cyclic), RequirementsValidationError);
  });

  it('validates and defensively clones a durable requirements session', () => {
    const session = createSession();
    session.savedAnalysisId = session.currentAnalysis?.id;
    const validated = validateRequirementsSession(session);

    assert.deepStrictEqual(validated, session);
    assert.notStrictEqual(validated, session);
    assert.notStrictEqual(validated.turns, session.turns);
    assert.notStrictEqual(validated.currentAnalysis, session.currentAnalysis);
    assert.notStrictEqual(
      validated.turns[0]?.analysis,
      session.turns[0]?.analysis
    );
    validated.pendingQuestionIds.length = 0;
    assert(session.pendingQuestionIds.length > 0);
  });

  it('rejects malformed session turns and stale current analysis', () => {
    const unsupportedVersion = createSession() as unknown as {
      schemaVersion: number;
    };
    unsupportedVersion.schemaVersion = 2;
    assert.throws(
      () => validateRequirementsSession(unsupportedVersion),
      RequirementsValidationError
    );

    const answerWithoutQuestion = createSession();
    const answerTurn = answerWithoutQuestion.turns[0];
    assert(answerTurn);
    answerTurn.kind = 'ANSWER';
    assert.throws(
      () => validateRequirementsSession(answerWithoutQuestion),
      RequirementsValidationError
    );

    const descriptionWithQuestion = createSession();
    const descriptionTurn = descriptionWithQuestion.turns[0];
    assert(descriptionTurn);
    descriptionTurn.questionId =
      descriptionWithQuestion.pendingQuestionIds[0] ?? 'question-missing';
    assert.throws(
      () => validateRequirementsSession(descriptionWithQuestion),
      RequirementsValidationError
    );

    const staleCurrentAnalysis = createSession();
    staleCurrentAnalysis.currentAnalysis = analyze(completeInput);
    assert.throws(
      () => validateRequirementsSession(staleCurrentAnalysis),
      RequirementsValidationError
    );
  });

  it('rejects invalid pending question references and more than 50 turns', () => {
    const invalidPendingReference = createSession();
    invalidPendingReference.pendingQuestionIds = ['question-does-not-exist'];
    assert.throws(
      () => validateRequirementsSession(invalidPendingReference),
      RequirementsValidationError
    );

    const tooManyTurns = createSession();
    const template = tooManyTurns.turns[0];
    assert(template);
    tooManyTurns.turns = Array.from({ length: 51 }, (_, index) => ({
      ...structuredClone(template),
      id: createStableRequirementId('requirements-turn', String(index)),
    }));
    tooManyTurns.currentAnalysis = structuredClone(
      tooManyTurns.turns.at(-1)?.analysis ?? null
    );
    assert.throws(
      () => validateRequirementsSession(tooManyTurns),
      RequirementsValidationError
    );
  });

  it('keeps AI suggestions unconfirmed and prevents them from satisfying gaps', () => {
    const base = analyze('Design a REST API architecture.');
    const aiActor: AnalysisItem = {
      id: createStableRequirementId('actor', 'Suggested user'),
      value: 'Suggested user',
      confidence: 0.6,
      provenance: {
        kind: 'AI_SUGGESTION',
        confirmation: 'UNCONFIRMED',
        evidence: [],
        provider: 'test-ai',
      },
    };
    const aiRequirement: RequirementItem = {
      id: createStableRequirementId(
        'functional-requirement',
        'Suggested user must sign in.'
      ),
      value: 'Suggested user must sign in.',
      confidence: 0.6,
      provenance: {
        kind: 'AI_SUGGESTION',
        confirmation: 'UNCONFIRMED',
        evidence: [],
        provider: 'test-ai',
      },
      modality: 'MUST',
      actorRefs: [aiActor.id],
      entityRefs: [],
    };
    const merged = mergeValidatedAiSuggestions(
      base,
      { actors: [aiActor], functionalRequirements: [aiRequirement] },
      { now: NOW }
    );

    assert.strictEqual(merged.mode, 'AI_ENRICHED');
    assert.strictEqual(merged.status, 'NEEDS_CLARIFICATION');
    assert(
      merged.functionalRequirements.some(
        (item) => item.provenance.kind === 'AI_SUGGESTION'
      )
    );

    const confirmedSuggestion = structuredClone(aiRequirement);
    confirmedSuggestion.provenance.confirmation = 'CONFIRMED';
    assert.throws(
      () =>
        mergeValidatedAiSuggestions(base, {
          functionalRequirements: [confirmedSuggestion],
        }),
      RequirementsValidationError
    );
  });

  it('rejects AI-confirmed aggregates and forbidden control characters', () => {
    const aiConfirmed = analyze(completeInput);
    const requirement = aiConfirmed.functionalRequirements[0];
    assert(requirement);
    requirement.provenance.kind = 'AI_SUGGESTION';
    assert.throws(
      () => validateRequirementsAnalysis(aiConfirmed),
      RequirementsValidationError
    );

    assert.throws(
      () => analyze('Design an API architecture.\u0000'),
      RequirementsValidationError
    );
    const controlledValue = analyze(completeInput);
    requireProjectGoal(controlledValue).value += '\u0007';
    assert.throws(
      () => validateRequirementsAnalysis(controlledValue),
      RequirementsValidationError
    );
  });
});

describe('deterministic analysis engine — Epic 2', () => {
  it('extracts labeled items with EXPLICIT confidence 1.0', () => {
    const analysis = analyze('Goal: Build a system.\nFR: User must log in.');
    assert.equal(analysis.projectGoal?.confidence, 1.0);
    assert.equal(analysis.projectGoal?.provenance.kind, 'USER_EXPLICIT');
    assert.equal(analysis.functionalRequirements[0]?.confidence, 1.0);
    assert.equal(analysis.functionalRequirements[0]?.provenance.kind, 'USER_EXPLICIT');
  });

  it('extracts inferred items with configurable confidence', () => {
    const analysis = analyzeRequirementsDeterministically(
      'The system must log in.',
      { now: NOW, inferenceConfidence: 0.5 }
    );
    const req = analysis.functionalRequirements.find(
      (r) => r.provenance.kind === 'DETERMINISTIC_INFERENCE'
    );
    assert(req);
    assert.equal(req.confidence, 0.5);
  });

  it('marks inferred items with DETERMINISTIC_INFERENCE provenance', () => {
    const analysis = analyze('Design an API. User must log in.');
    const inferred = analysis.functionalRequirements.find(
      (r) => r.provenance.kind === 'DETERMINISTIC_INFERENCE'
    );
    assert(inferred);
    assert.equal(inferred?.confidence, 0.7);
  });

  it('recognizes Indonesian labels', () => {
    const input = [
      'Tujuan: Bangun sistem manajemen.',
      'Masalah: Proses manual lambat.',
      'Aktor: Admin, Pelanggan',
      'Kebutuhan fungsional: Admin harus login.',
      'Kendala: Pakai PostgreSQL.',
      'Asumsi: Jaringan tersedia.',
    ].join('\n');
    const analysis = analyze(input);
    assert(analysis.projectGoal?.value.includes('Bangun sistem'));
    assert(analysis.actors.length >= 1);
    assert(analysis.functionalRequirements.length >= 1);
    assert(analysis.constraints.length >= 1);
    assert(analysis.assumptions.length >= 1);
  });

  it('extracts free-text actors from non-labeled text', () => {
    const analysis = analyze('Admin users must manage orders. Customers can view invoices.');
    const found = analysis.actors.filter((a) => a.provenance.kind === 'DETERMINISTIC_INFERENCE');
    assert(found.length > 0);
    const names = found.map((a) => a.value.toLocaleLowerCase('en-US'));
    assert(names.some((n) => n.includes('admin') || n.includes('customer')));
  });

  it('extracts free-text entities from non-labeled text', () => {
    const analysis = analyze(
      'The system processes a payment and an invoice. Products must be tracked.'
    );
    const inferred = analysis.entities.filter((e) => e.provenance.kind === 'DETERMINISTIC_INFERENCE');
    const names = inferred.map((e) => e.value.toLocaleLowerCase('en-US'));
    assert(names.some((n) => n.includes('invoice') || n.includes('payment') || n.includes('product')));
  });

  it('recognizes Indonesian free-text keywords for actors', () => {
    const analysis = analyze('Pengguna harus bisa login. Admin mengelola laporan.');
    const found = analysis.actors.filter((a) => a.provenance.kind === 'DETERMINISTIC_INFERENCE');
    const names = found.map((a) => a.value.toLocaleLowerCase('en-US'));
    assert(names.some((n) => n.includes('pengguna') || n.includes('admin')));
  });

  it('handles free-text business rules without label', () => {
    const analysis = analyze('Only admin users may cancel orders. Students cannot delete records.');
    const rules = analysis.businessRules.filter((r) => r.provenance.kind === 'DETERMINISTIC_INFERENCE');
    assert(rules.length > 0);
  });

  it('handles Indonesian project description end-to-end', () => {
    const input = [
      'Tujuan: Aplikasi pemesanan makanan online.',
      'Masalah: Pelanggan sulit mencari restoran.',
      'Aktor: Pelanggan, Admin restoran',
      'Kebutuhan fungsional: Pelanggan harus cari restoran.',
      'Kebutuhan non-fungsional: Tersedia 99.9%.',
      'Kendala: Pakai Node.js dan PostgreSQL.',
      'Asumsi: Koneksi internet stabil.',
    ].join('\n');
    const analysis = analyze(input);
    assert(analysis.projectGoal);
    assert(analysis.actors.length > 0);
    assert(analysis.functionalRequirements.length > 0);
    assert.equal(analysis.projectGoal.confidence, 1.0);
  });
});
