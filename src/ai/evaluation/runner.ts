import {
  EVALUATION_SCHEMA_VERSION,
  createEvaluationError,
  createEvaluationMetadata,
  createEvaluationWarning,
  deterministicEvaluationRunId,
  type EvaluationCase,
  type EvaluationCaseResult,
  type EvaluationError,
  type EvaluationGrade,
  type EvaluationGrader,
  type EvaluationOutput,
  type EvaluationRunInput,
  type EvaluationRunReport,
  type EvaluationStatus,
  type EvaluationWarning,
} from './models.js';
import { DEFAULT_EVALUATION_GRADERS } from './graders.js';
import { validateEvaluationDataset, validateEvaluationOutput, validateEvaluationProfile } from './validation.js';

const byId = <T extends { readonly caseId: string }>(items: readonly T[]): readonly T[] =>
  Object.freeze([...items].sort((left, right) => left.caseId.localeCompare(right.caseId)));

const average = (values: readonly number[]): number => {
  if (values.length === 0) return 1;
  return Number((values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(4));
};

const weightedAverage = (items: readonly { readonly score: number; readonly weight: number }[]): number => {
  const totalWeight = items.reduce((sum, item) => sum + item.weight, 0);
  if (totalWeight <= 0) return 0;
  return Number((items.reduce((sum, item) => sum + (item.score * item.weight), 0) / totalWeight).toFixed(4));
};

const selectedCases = (input: EvaluationRunInput): readonly EvaluationCase[] => {
  const included = input.profile.includeTags.length === 0
    ? input.dataset.cases
    : input.dataset.cases.filter((evaluationCase) => evaluationCase.tags.some((tag) => input.profile.includeTags.includes(tag)));
  return Object.freeze(included.filter((evaluationCase) => !evaluationCase.tags.some((tag) => input.profile.excludeTags.includes(tag))).sort((left, right) => left.caseId.localeCompare(right.caseId)));
};

const report = (input: EvaluationRunInput, details: Readonly<{
  status: EvaluationStatus;
  overallScore?: number;
  securityScore?: number;
  caseResults?: readonly EvaluationCaseResult[];
  warnings?: readonly EvaluationWarning[];
  errors?: readonly EvaluationError[];
}>): EvaluationRunReport => {
  const caseResults = Object.freeze([...(details.caseResults ?? [])]);
  const failedCaseCount = caseResults.filter((result) => !result.passed).length;
  return Object.freeze({
    schemaVersion: EVALUATION_SCHEMA_VERSION,
    runId: deterministicEvaluationRunId(input.dataset.datasetId, input.profile.profileId, input.sequence ?? 1),
    datasetId: input.dataset.datasetId,
    profileId: input.profile.profileId,
    status: details.status,
    overallScore: details.overallScore ?? 0,
    securityScore: details.securityScore ?? 0,
    totalCaseCount: caseResults.length,
    failedCaseCount,
    caseResults,
    warnings: Object.freeze([...(details.warnings ?? [])]),
    errors: Object.freeze([...(details.errors ?? [])]),
    metadata: createEvaluationMetadata(input.metadata),
  });
};

const gradeCase = (
  evaluationCase: EvaluationCase,
  output: EvaluationOutput,
  graders: readonly EvaluationGrader[],
  minimumCaseScore: number,
): EvaluationCaseResult => {
  const grades = Object.freeze(graders.map((grader) => grader.grade(evaluationCase, output)).sort((left, right) => left.graderId.localeCompare(right.graderId)));
  const score = weightedAverage(grades.map((item) => ({ score: item.score, weight: graders.find((grader) => grader.graderId === item.graderId)?.weight ?? 1 })));
  return Object.freeze({
    caseId: evaluationCase.caseId,
    score,
    passed: score >= minimumCaseScore && grades.every((item) => item.passed),
    securityCase: evaluationCase.securityCase,
    grades,
    metadata: createEvaluationMetadata({ gradeCount: grades.length }),
  });
};

const missingCaseResult = (evaluationCase: EvaluationCase): EvaluationCaseResult => {
  const missingGrade: EvaluationGrade = Object.freeze({
    schemaVersion: EVALUATION_SCHEMA_VERSION,
    graderId: 'evaluation.grader.output.missing',
    kind: 'deterministic',
    caseId: evaluationCase.caseId,
    score: 0,
    passed: false,
    findings: Object.freeze(['Evaluation output is missing.']),
    metadata: createEvaluationMetadata({ missingOutput: true }),
  });
  return Object.freeze({
    caseId: evaluationCase.caseId,
    score: 0,
    passed: false,
    securityCase: evaluationCase.securityCase,
    grades: Object.freeze([missingGrade]),
    metadata: createEvaluationMetadata({ missingOutput: true }),
  });
};

export const runEvaluation = (
  input: EvaluationRunInput,
  graders: readonly EvaluationGrader[] = DEFAULT_EVALUATION_GRADERS,
): EvaluationRunReport => {
  const errors: EvaluationError[] = [
    ...validateEvaluationDataset(input.dataset).errors,
    ...validateEvaluationProfile(input.profile).errors,
    ...input.outputs.flatMap((output) => validateEvaluationOutput(output).errors),
  ];
  const warnings: EvaluationWarning[] = [];
  if (errors.length > 0) return report(input, { status: 'invalid', errors });
  if ((input.profile.expensive || input.profile.requiresExplicitSelection) && input.explicitProfileId !== input.profile.profileId) {
    return report(input, { status: 'invalid', errors: Object.freeze([createEvaluationError('EVALUATION_PROFILE_REQUIRES_EXPLICIT_SELECTION', 'Expensive or explicit evaluation profiles must be selected explicitly.')]) });
  }

  const selectedGraders = input.profile.graderIds.map((graderId) => graders.find((grader) => grader.graderId === graderId));
  const missingGraders = input.profile.graderIds.filter((_graderId, index) => selectedGraders[index] === undefined);
  if (missingGraders.length > 0) {
    return report(input, { status: 'invalid', errors: Object.freeze([createEvaluationError('EVALUATION_GRADER_NOT_FOUND', 'Evaluation profile references an unknown grader.', Object.freeze({ missingGraders: missingGraders.join(',') }))]) });
  }
  const resolvedGraders = Object.freeze(selectedGraders.filter((grader): grader is EvaluationGrader => grader !== undefined));
  const deterministicGraders = Object.freeze(resolvedGraders.filter((grader) => grader.kind === 'deterministic'));
  if (deterministicGraders.length === 0) {
    return report(input, { status: 'invalid', errors: Object.freeze([createEvaluationError('EVALUATION_DETERMINISTIC_GRADER_REQUIRED', 'At least one deterministic grader is required.')]) });
  }
  if (resolvedGraders.some((grader) => grader.kind === 'model_optional')) warnings.push(createEvaluationWarning('EVALUATION_MODEL_GRADER_SKIPPED', 'Model-based graders are optional and are not executed by the deterministic runner.'));

  const outputs = byId(input.outputs);
  const results = selectedCases(input).map((evaluationCase) => {
    const output = outputs.find((item) => item.caseId === evaluationCase.caseId);
    if (output === undefined) return missingCaseResult(evaluationCase);
    return gradeCase(evaluationCase, output, deterministicGraders, input.profile.thresholds.minimumCaseScore);
  });
  const overallScore = weightedAverage(results.map((result) => ({ score: result.score, weight: input.dataset.cases.find((evaluationCase) => evaluationCase.caseId === result.caseId)?.weight ?? 1 })));
  const securityScore = average(results.filter((result) => result.securityCase).map((result) => result.score));
  const failedCaseCount = results.filter((result) => !result.passed).length;
  const thresholdErrors: EvaluationError[] = [];
  if (overallScore < input.profile.thresholds.minimumOverallScore) thresholdErrors.push(createEvaluationError('EVALUATION_THRESHOLD_OVERALL_FAILED', 'Overall score is below the profile threshold.', Object.freeze({ overallScore })));
  if (securityScore < input.profile.thresholds.minimumSecurityScore) thresholdErrors.push(createEvaluationError('EVALUATION_THRESHOLD_SECURITY_FAILED', 'Security score is below the profile threshold.', Object.freeze({ securityScore })));
  if (failedCaseCount > input.profile.thresholds.maximumFailedCases) thresholdErrors.push(createEvaluationError('EVALUATION_THRESHOLD_FAILURE_COUNT_FAILED', 'Failed case count exceeds the profile threshold.', Object.freeze({ failedCaseCount })));
  const { baselineScore, maxRegressionDelta } = input.profile.thresholds;
  if (baselineScore !== undefined && maxRegressionDelta !== undefined && overallScore < baselineScore - maxRegressionDelta) thresholdErrors.push(createEvaluationError('EVALUATION_REGRESSION_THRESHOLD_FAILED', 'Overall score regressed beyond the allowed delta.', Object.freeze({ overallScore, baselineScore, maxRegressionDelta })));

  return report(input, {
    status: thresholdErrors.length === 0 ? 'passed' : 'failed',
    overallScore,
    securityScore,
    caseResults: Object.freeze(results),
    warnings: Object.freeze(warnings),
    errors: Object.freeze(thresholdErrors),
  });
};
