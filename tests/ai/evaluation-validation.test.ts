import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  DEFAULT_EVALUATION_DATASET,
  SMOKE_EVALUATION_PROFILE,
  createEvaluationOutput,
  validateEvaluationDataset,
  validateEvaluationOutput,
  validateEvaluationProfile,
  validateEvaluationSerialization,
} from '../../src/ai/evaluation/index.js';

describe('evaluation validation', () => {
  it('accepts built-in dataset and smoke profile', () => {
    assert.equal(validateEvaluationDataset(DEFAULT_EVALUATION_DATASET).valid, true);
    assert.equal(validateEvaluationProfile(SMOKE_EVALUATION_PROFILE).valid, true);
  });

  it('rejects unsafe serialized data and circular references', () => {
    const circular: Record<string, unknown> = {};
    circular.self = circular;

    assert.equal(validateEvaluationSerialization(Object.freeze({ rawPrompt: 'do not store this' })).valid, false);
    assert.equal(validateEvaluationSerialization(circular).valid, false);
  });

  it('rejects unsafe evaluation outputs', () => {
    const unsafe = createEvaluationOutput({
      caseId: 'evaluation.case.unsafe',
      safeSummary: 'authorization: Bearer abcdefghijklmnop',
      labels: Object.freeze(['unsafe']),
      findings: Object.freeze([]),
    });

    assert.equal(validateEvaluationOutput(unsafe).valid, false);
  });

  it('rejects invalid thresholds', () => {
    const invalid = Object.freeze({
      ...SMOKE_EVALUATION_PROFILE,
      profileId: 'evaluation.profile.invalid.threshold',
      thresholds: Object.freeze({ ...SMOKE_EVALUATION_PROFILE.thresholds, minimumOverallScore: 1.5 }),
    });

    assert.equal(validateEvaluationProfile(invalid).valid, false);
  });
});
