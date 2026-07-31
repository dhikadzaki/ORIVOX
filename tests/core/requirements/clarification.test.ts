import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { analyzeRequirementsDeterministically } from '../../../src/core/requirements/deterministic-analyzer.js';
import {
  generateClarificationQuestions,
  buildClarificationContext,
  validateClarificationAnswer,
} from '../../../src/core/requirements/clarification-engine.js';
import type { EnrichedClarificationQuestion } from '../../../src/core/requirements/clarification.types.js';

const NOW = '2026-07-27T12:00:00.000Z';
const analyze = (input: string) => analyzeRequirementsDeterministically(input, { now: NOW });

describe('clarification engine context', () => {
  it('detects missing goal', () => {
    const a = analyze('The system must process orders.');
    const ctx = buildClarificationContext(a);
    assert.equal(ctx.hasGoal, false);
    assert.equal(ctx.hasActors, false);
    assert.equal(ctx.language, 'en');
  });

  it('detects present fields', () => {
    const input = 'Goal: Build a system.\nActor: User\nFR: Login.';
    const ctx = buildClarificationContext(analyze(input));
    assert.equal(ctx.hasGoal, true);
    assert.equal(ctx.hasActors, true);
    assert.equal(ctx.hasFunctionalRequirements, true);
  });

  it('detects Indonesian language', () => {
    const a = analyze('Tujuan: Bangun aplikasi.');
    const ctx = buildClarificationContext(a);
    assert.equal(ctx.language, 'id');
  });

  it('detects unsupported scope', () => {
    const a = analyze('Write a poem.');
    const ctx = buildClarificationContext(a);
    assert.equal(ctx.unsupported, true);
  });
});

describe('clarification question generation', () => {
  it('generates goal question when goal is missing', () => {
    const a = analyze('The system must process orders.');
    const questions = generateClarificationQuestions(a);
    assert(questions.some((q) => q.reason === 'MISSING_REQUIRED_INFORMATION' && q.category === 'project_goal'));
  });

  it('generates actors question when actors are missing', () => {
    const a = analyze('Goal: Build a system.\nFR: System must process orders.');
    const questions = generateClarificationQuestions(a);
    assert(questions.some((q) => q.reason === 'UNSPECIFIED_ACTOR'));
  });

  it('generates functional requirement question when missing', () => {
    const a = analyze('Goal: Build a system.\nActor: User');
    const questions = generateClarificationQuestions(a);
    assert(questions.some((q) => q.category === 'functional_requirement'));
  });

  it('generates NFR question when missing', () => {
    const a = analyze('Goal: Build a system.\nActor: User\nFR: System must log in.');
    const questions = generateClarificationQuestions(a);
    assert(questions.some((q) => q.reason === 'UNSPECIFIED_QUALITY_ATTRIBUTE'));
  });

  it('generates constraint question when missing', () => {
    const a = analyze('Goal: Build a system.\nActor: User\nFR: System must log in.');
    const questions = generateClarificationQuestions(a);
    assert(questions.some((q) => q.reason === 'UNSPECIFIED_CONSTRAINT'));
  });

  it('does not generate questions for fields that are already specified', () => {
    const input = [
      'Goal: Build an order system.',
      'Actor: Customer, Admin',
      'FR: Customer must create orders.',
      'NFR: 99.9% uptime.',
      'Constraint: Node.js.',
    ].join('\n');
    const a = analyze(input);
    const questions = generateClarificationQuestions(a);
    assert.equal(questions.filter((q) => q.category === 'project_goal').length, 0);
    assert.equal(questions.filter((q) => q.category === 'user_actor').length, 0);
  });

  it('detects ambiguous scope', () => {
    const a = analyze('Help me make a platform.');
    const questions = generateClarificationQuestions(a);
    assert(questions.some((q) => q.reason === 'AMBIGUOUS_STATEMENT'));
  });

  it('returns empty for out-of-scope input', () => {
    const a = analyze('Write me a romantic poem about love.');
    assert.equal(a.status, 'OUT_OF_SCOPE');
    const questions = generateClarificationQuestions(a);
    assert.equal(questions.length, 0);
  });
});

describe('clarification priority', () => {
  it('puts CRITICAL before HIGH before MEDIUM', () => {
    const a = analyze('The system must process orders.');
    const questions = generateClarificationQuestions(a);
    const priorities = questions.map((q) => q.priority);
    const criticalIdx = priorities.indexOf('CRITICAL');
    const highIdx = priorities.indexOf('HIGH');
    const mediumIdx = priorities.indexOf('MEDIUM');
    assert(criticalIdx >= 0);
    if (highIdx >= 0) assert(criticalIdx < highIdx);
    if (mediumIdx >= 0 && highIdx >= 0) assert(highIdx < mediumIdx);
  });

  it('assigns CRITICAL priority to goal and actor questions', () => {
    const a = analyze('The system must process orders.');
    const questions = generateClarificationQuestions(a);
    const critical = questions.filter((q) => q.priority === 'CRITICAL');
    assert(critical.some((q) => q.category === 'project_goal'));
    assert(critical.some((q) => q.category === 'user_actor'));
  });
});

describe('clarification deduplication', () => {
  it('does not generate duplicate questions for same gap type', () => {
    const a = analyze('The system must process orders.');
    const questions = generateClarificationQuestions(a);
    const counts = new Map<string, number>();
    for (const q of questions) {
      const key = `${q.category}:${q.reason}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    for (const [, count] of counts) {
      assert.equal(count, 1);
    }
  });
});

describe('clarification grouping', () => {
  it('assigns group to every question', () => {
    const a = analyze('The system must process orders.');
    const questions = generateClarificationQuestions(a);
    assert(questions.length > 0);
    for (const q of questions) {
      assert(typeof q.group === 'string');
      assert(q.group.length > 0);
    }
  });

  it('sorts by group then priority', () => {
    const a = analyze('The system must process orders.');
    const questions = generateClarificationQuestions(a);
    const groupOrder = ['project_foundation', 'users_and_access', 'functional_behavior', 'data_and_rules', 'integrations', 'quality_attributes', 'constraints_and_delivery'];
    for (let i = 1; i < questions.length; i += 1) {
      const prev = questions[i - 1];
      const curr = questions[i];
      const prevG = groupOrder.indexOf(prev.group);
      const currG = groupOrder.indexOf(curr.group);
      assert(prevG <= currG, `Group order violation: ${prev.group} > ${curr.group}`);
    }
  });
});

describe('clarification configuration', () => {
  it('respects maxQuestions limit', () => {
    const a = analyze('The system must process orders.');
    const limited = generateClarificationQuestions(a, { maxQuestions: 3 });
    assert(limited.length <= 3);
  });

  it('respects maxQuestionsPerCategory limit', () => {
    const a = analyze('The system must process orders.');
    const questions = generateClarificationQuestions(a, { maxQuestionsPerCategory: 1 });
    const perCat = new Map<string, number>();
    for (const q of questions) {
      perCat.set(q.category, (perCat.get(q.category) ?? 0) + 1);
    }
    for (const [, count] of perCat) {
      assert(count <= 1);
    }
  });

  it('filters by minimumPriority', () => {
    const a = analyze('The system must process orders.');
    const critical = generateClarificationQuestions(a, { minimumPriority: 'CRITICAL' });
    for (const q of critical) {
      assert.equal(q.priority, 'CRITICAL');
    }
  });

  it('filters out optional questions when includeOptional=false', () => {
    const a = analyze('Goal: Build system.\nActor: User\nFR: System must log in.');
    const onlyRequired = generateClarificationQuestions(a, { includeOptional: false });
    for (const q of onlyRequired) {
      assert.equal(q.required, true);
    }
  });
});

describe('clarification provenance', () => {
  it('every question has a deterministic rule provenance', () => {
    const a = analyze('The system must process orders.');
    const questions = generateClarificationQuestions(a);
    for (const q of questions) {
      assert.equal(q.provenance.kind, 'DETERMINISTIC_INFERENCE');
      assert(typeof q.provenance.ruleId === 'string');
      assert(q.provenance.ruleId.length > 0);
    }
  });
});

describe('clarification expected answer types', () => {
  it('has expectedAnswerType on every question', () => {
    const a = analyze('The system must process orders.');
    const questions = generateClarificationQuestions(a);
    for (const q of questions) {
      assert(typeof q.expectedAnswerType === 'string');
      assert(q.expectedAnswerType.length > 0);
    }
  });

  it('scope ambiguity question uses boolean type', () => {
    const a = analyze('Help me make a platform.');
    const questions = generateClarificationQuestions(a);
    const scopeQ = questions.find((q) => q.reason === 'AMBIGUOUS_STATEMENT');
    assert(scopeQ);
    assert.equal(scopeQ.expectedAnswerType, 'boolean');
  });
});

describe('clarification answer validation', () => {
  it('rejects empty answer', () => {
    const q: EnrichedClarificationQuestion = {
      id: 'q1', question: 'Test?', category: 'project_goal', reason: 'MISSING_REQUIRED_INFORMATION',
      priority: 'HIGH', status: 'open', required: true, confidence: 1.0,
      provenance: { kind: 'DETERMINISTIC_INFERENCE', ruleId: 'r1', sourceIds: [] },
      group: 'project_foundation', relatedRequirementIds: [], relatedEntityIds: [],
      expectedAnswerType: 'free_text', language: 'en',
    };
    assert.equal(validateClarificationAnswer('', q), 'Answer must not be empty');
    assert.equal(validateClarificationAnswer('  ', q), 'Answer must not be empty');
  });

  it('validates boolean answers', () => {
    const q: EnrichedClarificationQuestion = {
      id: 'q1', question: 'Test?', category: 'project_scope', reason: 'AMBIGUOUS_STATEMENT',
      priority: 'CRITICAL', status: 'open', required: true, confidence: 1.0,
      provenance: { kind: 'DETERMINISTIC_INFERENCE', ruleId: 'r1', sourceIds: [] },
      group: 'project_foundation', relatedRequirementIds: [], relatedEntityIds: [],
      expectedAnswerType: 'boolean', language: 'en',
    };
    assert.equal(validateClarificationAnswer('yes', q), null);
    assert.equal(validateClarificationAnswer('no', q), null);
    assert.equal(validateClarificationAnswer('maybe', q), 'Answer must be yes or no');
  });

  it('validates single_choice against options', () => {
    const q: EnrichedClarificationQuestion = {
      id: 'q1', question: 'Auth?', category: 'authentication', reason: 'UNSPECIFIED_CONSTRAINT',
      priority: 'HIGH', status: 'open', required: false, confidence: 0.9,
      provenance: { kind: 'DETERMINISTIC_INFERENCE', ruleId: 'r1', sourceIds: [] },
      group: 'users_and_access', relatedRequirementIds: [], relatedEntityIds: [],
      expectedAnswerType: 'single_choice', language: 'en',
      suggestedOptions: ['OAuth', 'Password'],
    };
    assert.equal(validateClarificationAnswer('OAuth', q), null);
    assert.equal(validateClarificationAnswer('SAML', q), 'Answer must be one of: OAuth, Password');
  });
});

describe('Indonesian language support', () => {
  it('generates questions from Indonesian input with language field', () => {
    const a = analyze('Buat aplikasi absensi.');
    const questions = generateClarificationQuestions(a);
    assert(questions.length > 0);
    for (const q of questions) {
      assert.equal(q.language, 'id');
    }
  });
});

describe('stable ordering', () => {
  it('returns the same questions for the same input', () => {
    const a = analyze('The system must process orders.');
    const q1 = generateClarificationQuestions(a);
    const q2 = generateClarificationQuestions(a);
    assert.equal(q1.length, q2.length);
    for (let i = 0; i < q1.length; i += 1) {
      assert.equal(q1[i].id, q2[i].id);
      assert.equal(q1[i].priority, q2[i].priority);
    }
  });
});
