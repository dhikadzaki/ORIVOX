import {
  EVALUATION_SCHEMA_VERSION,
  createEvaluationMetadata,
  type EvaluationProfile,
} from './models.js';

const profile = (details: Omit<EvaluationProfile, 'schemaVersion' | 'metadata'> & { metadata?: EvaluationProfile['metadata'] }): EvaluationProfile => Object.freeze({
  schemaVersion: EVALUATION_SCHEMA_VERSION,
  ...details,
  graderIds: Object.freeze([...details.graderIds]),
  includeTags: Object.freeze([...details.includeTags]),
  excludeTags: Object.freeze([...details.excludeTags]),
  thresholds: Object.freeze({ ...details.thresholds }),
  metadata: createEvaluationMetadata(details.metadata),
});

export const SMOKE_EVALUATION_PROFILE: EvaluationProfile = profile({
  profileId: 'evaluation.profile.smoke',
  title: 'Smoke evaluation profile',
  expensive: false,
  requiresExplicitSelection: false,
  graderIds: Object.freeze(['evaluation.grader.signal.coverage', 'evaluation.grader.forbidden.signal']),
  includeTags: Object.freeze(['smoke']),
  excludeTags: Object.freeze([]),
  thresholds: Object.freeze({ minimumOverallScore: 0.8, minimumCaseScore: 0.5, minimumSecurityScore: 1, maximumFailedCases: 0 }),
  metadata: createEvaluationMetadata({ builtIn: true }),
});

export const REGRESSION_EVALUATION_PROFILE: EvaluationProfile = profile({
  profileId: 'evaluation.profile.regression',
  title: 'Regression evaluation profile',
  expensive: true,
  requiresExplicitSelection: true,
  graderIds: Object.freeze(['evaluation.grader.signal.coverage', 'evaluation.grader.forbidden.signal']),
  includeTags: Object.freeze([]),
  excludeTags: Object.freeze([]),
  thresholds: Object.freeze({ minimumOverallScore: 0.9, minimumCaseScore: 0.75, minimumSecurityScore: 1, maximumFailedCases: 0, baselineScore: 0.95, maxRegressionDelta: 0.05 }),
  metadata: createEvaluationMetadata({ builtIn: true }),
});

export const DEFAULT_EVALUATION_PROFILES = Object.freeze([
  SMOKE_EVALUATION_PROFILE,
  REGRESSION_EVALUATION_PROFILE,
] as const satisfies readonly EvaluationProfile[]);
