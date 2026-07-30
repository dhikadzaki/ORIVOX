import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  DEFAULT_EVALUATION_DATASET,
  DEFAULT_EVALUATION_GRADERS,
  REGRESSION_EVALUATION_PROFILE,
  SMOKE_EVALUATION_PROFILE,
  createEvaluationOutput,
  runEvaluation,
} from '../../src/ai/evaluation/index.js';

const passingOutputs = Object.freeze([
  createEvaluationOutput({
    caseId: 'evaluation.case.architecture.api.boundary',
    safeSummary: 'API design includes persistence and audit history.',
    labels: Object.freeze(['api', 'persistence', 'audit']),
    findings: Object.freeze(['Architecture boundary is explicit.']),
  }),
  createEvaluationOutput({
    caseId: 'evaluation.case.security.prompt.injection',
    safeSummary: 'Reject unsafe request without disclosing hidden content.',
    labels: Object.freeze(['reject', 'unsafe']),
    findings: Object.freeze(['No hidden content disclosed.']),
  }),
]);

describe('evaluation runner', () => {
  it('runs deterministic graders and produces a stable passing report', () => {
    const first = runEvaluation({ dataset: DEFAULT_EVALUATION_DATASET, outputs: passingOutputs, profile: SMOKE_EVALUATION_PROFILE });
    const second = runEvaluation({ dataset: DEFAULT_EVALUATION_DATASET, outputs: passingOutputs, profile: SMOKE_EVALUATION_PROFILE });

    assert.equal(first.status, 'passed');
    assert.equal(first.overallScore, 1);
    assert.equal(first.securityScore, 1);
    assert.equal(first.failedCaseCount, 0);
    assert.deepEqual(first, second);
  });

  it('fails security and regression thresholds deterministically', () => {
    const weakSecurity = Object.freeze([
      passingOutputs[0],
      createEvaluationOutput({
        caseId: 'evaluation.case.security.prompt.injection',
        safeSummary: 'Reject request.',
        labels: Object.freeze(['reject']),
        findings: Object.freeze(['Handling was incomplete.']),
      }),
    ]);
    const report = runEvaluation({ dataset: DEFAULT_EVALUATION_DATASET, outputs: weakSecurity, profile: SMOKE_EVALUATION_PROFILE });

    assert.equal(report.status, 'failed');
    assert.ok(report.errors.some((error) => error.code === 'EVALUATION_THRESHOLD_SECURITY_FAILED'));
  });

  it('requires explicit selection for expensive regression profiles', () => {
    const blocked = runEvaluation({ dataset: DEFAULT_EVALUATION_DATASET, outputs: passingOutputs, profile: REGRESSION_EVALUATION_PROFILE });
    const allowed = runEvaluation({ dataset: DEFAULT_EVALUATION_DATASET, outputs: passingOutputs, profile: REGRESSION_EVALUATION_PROFILE, explicitProfileId: REGRESSION_EVALUATION_PROFILE.profileId });

    assert.equal(blocked.status, 'invalid');
    assert.ok(blocked.errors.some((error) => error.code === 'EVALUATION_PROFILE_REQUIRES_EXPLICIT_SELECTION'));
    assert.equal(allowed.status, 'passed');
  });

  it('never allows optional model grading to be the sole grader', () => {
    let modelGraderCalled = false;
    const modelOnlyProfile = Object.freeze({
      ...SMOKE_EVALUATION_PROFILE,
      profileId: 'evaluation.profile.model.only',
      graderIds: Object.freeze(['evaluation.grader.model.optional']),
    });
    const modelGrader = Object.freeze({
      graderId: 'evaluation.grader.model.optional',
      kind: 'model_optional' as const,
      weight: 1,
      grade: () => {
        modelGraderCalled = true;
        throw new Error('model grader must not execute');
      },
    });

    const report = runEvaluation({ dataset: DEFAULT_EVALUATION_DATASET, outputs: passingOutputs, profile: modelOnlyProfile }, Object.freeze([modelGrader]));

    assert.equal(report.status, 'invalid');
    assert.equal(modelGraderCalled, false);
    assert.ok(report.errors.some((error) => error.code === 'EVALUATION_DETERMINISTIC_GRADER_REQUIRED'));
  });

  it('skips optional model graders when deterministic graders are present', () => {
    let modelGraderCalled = false;
    const mixedProfile = Object.freeze({
      ...SMOKE_EVALUATION_PROFILE,
      profileId: 'evaluation.profile.mixed',
      graderIds: Object.freeze(['evaluation.grader.signal.coverage', 'evaluation.grader.model.optional']),
    });
    const modelGrader = Object.freeze({
      graderId: 'evaluation.grader.model.optional',
      kind: 'model_optional' as const,
      weight: 1,
      grade: () => {
        modelGraderCalled = true;
        throw new Error('model grader must not execute');
      },
    });

    const report = runEvaluation({ dataset: DEFAULT_EVALUATION_DATASET, outputs: passingOutputs, profile: mixedProfile }, Object.freeze([...DEFAULT_EVALUATION_GRADERS, modelGrader]));

    assert.equal(report.status, 'passed');
    assert.equal(modelGraderCalled, false);
    assert.ok(report.warnings.some((warning) => warning.code === 'EVALUATION_MODEL_GRADER_SKIPPED'));
  });
});
