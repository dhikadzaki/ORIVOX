import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { runRequirementsPipeline } from '../../../src/core/requirements/pipeline.js';
import { PipelineError } from '../../../src/core/requirements/pipeline.types.js';

describe('pipeline integration — happy paths', () => {
  it('executes end-to-end with a complete English project', () => {
    const input = [
      'Goal: Build an order management system.',
      'Actor: Customer, Admin',
      'FR: Customer must create orders.',
      'FR: Admin must manage inventory.',
      'NFR: 99.9% uptime.',
      'Constraint: Use PostgreSQL.',
    ].join('\n');

    const result = runRequirementsPipeline(input);
    assert(result.analysis);
    assert(result.clarificationQuestions.length >= 0);
    assert(result.validationReport);
    assert(result.trace.events.length >= 4);
    assert(result.trace.totalDurationMs >= 0);
  });

  it('executes end-to-end with an Indonesian project', () => {
    const input = [
      'Tujuan: Bangun aplikasi pemesanan.',
      'Aktor: Pelanggan, Admin',
      'Kebutuhan fungsional: Pelanggan harus cari produk.',
    ].join('\n');

    const result = runRequirementsPipeline(input);
    assert(result.analysis);
    assert(result.analysis.projectGoal?.value.includes('Bangun'));
    assert(result.clarificationQuestions.length >= 0);
  });

  it('executes with a minimal project (smallest viable)', () => {
    const result = runRequirementsPipeline('Design a REST API.');
    assert(result.analysis);
    assert(result.validationReport);
    assert(result.clarificationQuestions.length > 0);
  });
});

describe('pipeline integration — edge cases and hardening', () => {
  it('handles empty string input', () => {
    assert.throws(
      () => runRequirementsPipeline(''),
      (err: unknown) => err instanceof PipelineError && err.stage === 'input'
    );
  });

  it('handles whitespace-only input', () => {
    assert.throws(
      () => runRequirementsPipeline('   \n\n  '),
      (err: unknown) => err instanceof PipelineError && err.stage === 'input'
    );
  });

  it('handles very long input (20k chars)', () => {
    const input = 'Goal: Build system.\nActor: User\nFR: Must login.\n' + 'x'.repeat(20000);
    const result = runRequirementsPipeline(input);
    assert(result.analysis);
    assert(result.validationReport);
  });

  it('handles input with Unicode and emoji', () => {
    const input = 'Goal: 🚀 Build system.\nActor: 👤 User\nFR: 🎯 Must login.';
    const result = runRequirementsPipeline(input);
    assert(result.analysis);
    assert(result.analysis.projectGoal);
    assert(result.analysis.actors.length > 0);
  });

  it('handles out-of-scope input gracefully', () => {
    const result = runRequirementsPipeline('Write a romantic poem about love.');
    assert(result.analysis.status === 'OUT_OF_SCOPE');
    assert.equal(result.clarificationQuestions.length, 0);
    assert(result.validationReport.status === 'FAIL'); // no goal, no actors, etc.
  });

  it('handles mixed English-Indonesian input', () => {
    const input = [
      'Goal: Build app.',
      'Aktor: User, Admin',
      'FR: User must login.',
    ].join('\n');
    const result = runRequirementsPipeline(input);
    assert(result.analysis);
    assert(result.analysis.actors.length > 0);
  });

  it('produces identical output for same input (determinism)', () => {
    const input = 'Goal: Build API.\nActor: User\nFR: User must call API.';
    const r1 = runRequirementsPipeline(input);
    const r2 = runRequirementsPipeline(input);
    assert.equal(r1.analysis.id, r2.analysis.id);
    assert.equal(r1.clarificationQuestions.length, r2.clarificationQuestions.length);
    assert.equal(r1.validationReport.status, r2.validationReport.status);
  });
});

describe('pipeline configuration', () => {
  it('respects custom inference confidence', () => {
    const input = 'The system must process orders.';
    const result = runRequirementsPipeline(input, {
      analysis: { inferenceConfidence: 0.5 },
    });
    const inferred = result.analysis.functionalRequirements.filter(
      (r) => r.provenance.kind === 'DETERMINISTIC_INFERENCE'
    );
    if (inferred.length > 0) {
      assert.equal(inferred[0].confidence, 0.5);
    }
  });

  it('respects max clarification questions', () => {
    const result = runRequirementsPipeline('Design an API.', {
      clarification: { maxQuestions: 3 },
    });
    assert(result.clarificationQuestions.length <= 3);
  });

  it('respects minimum priority filter', () => {
    const result = runRequirementsPipeline('Design an API.', {
      clarification: { minimumPriority: 'CRITICAL' },
    });
    for (const q of result.clarificationQuestions) {
      assert.equal(q.priority, 'CRITICAL');
    }
  });

  it('respects disabled validation warnings', () => {
    const input = 'The system must process orders.';
    const withWarnings = runRequirementsPipeline(input, {
      validation: { enableWarnings: true },
    });
    const withoutWarnings = runRequirementsPipeline(input, {
      validation: { enableWarnings: false },
    });
    assert(withWarnings.validationReport.issues.length >= withoutWarnings.validationReport.issues.length);
  });
});

describe('pipeline error handling', () => {
  it('throws PipelineError for invalid input', () => {
    assert.throws(
      () => runRequirementsPipeline(''),
      PipelineError
    );
  });

  it('includes stage info in PipelineError', () => {
    try {
      runRequirementsPipeline('');
      assert.fail('should throw');
    } catch (e) {
      if (e instanceof PipelineError) {
        assert.equal(e.stage, 'input');
      }
    }
  });
});

describe('pipeline trace', () => {
  it('records all stages in order', () => {
    const result = runRequirementsPipeline('Goal: Build.\nActor: User\nFR: Login.');
    const stages = result.trace.events.map((e) => e.stage);
    assert(stages.includes('input'));
    assert(stages.includes('analysis'));
    assert(stages.includes('clarification'));
    assert(stages.includes('validation'));
    assert(stages.includes('complete'));
  });

  it('records timing for each stage', () => {
    const result = runRequirementsPipeline('Goal: Build.\nActor: User\nFR: Login.');
    for (const event of result.trace.events) {
      if (event.status === 'completed') {
        assert(typeof event.durationMs === 'number');
        assert(event.durationMs >= 0);
      }
    }
  });
});
