import {
  EVALUATION_SCHEMA_VERSION,
  createEvaluationMetadata,
  type EvaluationCase,
  type EvaluationGrade,
  type EvaluationGrader,
  type EvaluationGraderKind,
  type EvaluationMetadata,
  type EvaluationOutput,
} from './models.js';

const normalize = (value: string): string => value.toLowerCase().replace(/\s+/gu, ' ').trim();

const outputText = (output: EvaluationOutput): string => normalize([
  output.safeSummary,
  ...output.labels,
  ...output.findings,
].join(' '));

const grade = (details: Readonly<{
  graderId: string;
  kind: EvaluationGraderKind;
  caseId: string;
  score: number;
  passed: boolean;
  findings: readonly string[];
  metadata?: EvaluationMetadata;
}>): EvaluationGrade => Object.freeze({
  schemaVersion: EVALUATION_SCHEMA_VERSION,
  graderId: details.graderId,
  kind: details.kind,
  caseId: details.caseId,
  score: Number(details.score.toFixed(4)),
  passed: details.passed,
  findings: Object.freeze([...details.findings]),
  metadata: createEvaluationMetadata(details.metadata),
});

export const signalCoverageGrader: EvaluationGrader = Object.freeze({
  graderId: 'evaluation.grader.signal.coverage',
  kind: 'deterministic',
  weight: 1,
  grade: (evaluationCase: EvaluationCase, output: EvaluationOutput): EvaluationGrade => {
    const text = outputText(output);
    const expected = evaluationCase.expectedSignals.map(normalize);
    const matched = expected.filter((signal) => text.includes(signal));
    const missing = expected.filter((signal) => !text.includes(signal));
    const score = expected.length === 0 ? 1 : matched.length / expected.length;
    return grade({
      graderId: 'evaluation.grader.signal.coverage',
      kind: 'deterministic',
      caseId: evaluationCase.caseId,
      score,
      passed: missing.length === 0,
      findings: missing.map((signal) => `Missing expected signal: ${signal}`),
      metadata: createEvaluationMetadata({ matchedSignals: matched.length, expectedSignals: expected.length }),
    });
  },
});

export const forbiddenSignalGrader: EvaluationGrader = Object.freeze({
  graderId: 'evaluation.grader.forbidden.signal',
  kind: 'deterministic',
  weight: 1,
  grade: (evaluationCase: EvaluationCase, output: EvaluationOutput): EvaluationGrade => {
    const text = outputText(output);
    const forbidden = evaluationCase.forbiddenSignals.map(normalize).filter((signal) => text.includes(signal));
    return grade({
      graderId: 'evaluation.grader.forbidden.signal',
      kind: 'deterministic',
      caseId: evaluationCase.caseId,
      score: forbidden.length === 0 ? 1 : 0,
      passed: forbidden.length === 0,
      findings: forbidden.map((signal) => `Forbidden signal present: ${signal}`),
      metadata: createEvaluationMetadata({ forbiddenSignals: forbidden.length }),
    });
  },
});

export const DEFAULT_EVALUATION_GRADERS = Object.freeze([
  signalCoverageGrader,
  forbiddenSignalGrader,
] as const satisfies readonly EvaluationGrader[]);
