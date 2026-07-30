export const EVALUATION_SCHEMA_VERSION = '1.0';

export type EvaluationMetadataValue = string | number | boolean | null;
export type EvaluationMetadata = Readonly<Record<string, EvaluationMetadataValue>>;

export const createEvaluationMetadata = (metadata: EvaluationMetadata = Object.freeze({})): EvaluationMetadata =>
  Object.freeze({ ...metadata });

export const isEvaluationMetadata = (value: unknown): value is EvaluationMetadata => {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  return Object.entries(value as Readonly<Record<string, unknown>>).every(([key, nested]) =>
    key.trim().length > 0 && (nested === null || typeof nested === 'string' || typeof nested === 'boolean' || (typeof nested === 'number' && Number.isFinite(nested)))
  );
};

export type EvaluationStatus = 'passed' | 'failed' | 'invalid';

export type EvaluationGraderKind = 'deterministic' | 'model_optional';

export type EvaluationJsonObject = { readonly [key: string]: EvaluationJsonValue };
export type EvaluationJsonArray = readonly EvaluationJsonValue[];
export type EvaluationJsonValue = string | number | boolean | null | EvaluationJsonArray | EvaluationJsonObject;

export type EvaluationCase = Readonly<{
  schemaVersion: typeof EVALUATION_SCHEMA_VERSION;
  caseId: string;
  title: string;
  input: string;
  expectedSignals: readonly string[];
  forbiddenSignals: readonly string[];
  tags: readonly string[];
  securityCase: boolean;
  weight: number;
  metadata: EvaluationMetadata;
}>;

export type EvaluationDataset = Readonly<{
  schemaVersion: typeof EVALUATION_SCHEMA_VERSION;
  datasetId: string;
  version: string;
  title: string;
  cases: readonly EvaluationCase[];
  metadata: EvaluationMetadata;
}>;

export type EvaluationOutput = Readonly<{
  schemaVersion: typeof EVALUATION_SCHEMA_VERSION;
  caseId: string;
  safeSummary: string;
  labels: readonly string[];
  findings: readonly string[];
  metadata: EvaluationMetadata;
}>;

export type EvaluationGrade = Readonly<{
  schemaVersion: typeof EVALUATION_SCHEMA_VERSION;
  graderId: string;
  kind: EvaluationGraderKind;
  caseId: string;
  score: number;
  passed: boolean;
  findings: readonly string[];
  metadata: EvaluationMetadata;
}>;

export type EvaluationGrader = Readonly<{
  graderId: string;
  kind: EvaluationGraderKind;
  weight: number;
  grade(evaluationCase: EvaluationCase, output: EvaluationOutput): EvaluationGrade;
}>;

export type EvaluationThresholds = Readonly<{
  minimumOverallScore: number;
  minimumCaseScore: number;
  minimumSecurityScore: number;
  maximumFailedCases: number;
  baselineScore?: number;
  maxRegressionDelta?: number;
}>;

export type EvaluationProfile = Readonly<{
  schemaVersion: typeof EVALUATION_SCHEMA_VERSION;
  profileId: string;
  title: string;
  expensive: boolean;
  requiresExplicitSelection: boolean;
  graderIds: readonly string[];
  includeTags: readonly string[];
  excludeTags: readonly string[];
  thresholds: EvaluationThresholds;
  metadata: EvaluationMetadata;
}>;

export type EvaluationError = Readonly<{
  code: string;
  message: string;
  severity: 'error' | 'critical';
  metadata: EvaluationMetadata;
}>;

export type EvaluationWarning = Readonly<{
  code: string;
  message: string;
  severity: 'info' | 'warning';
  metadata: EvaluationMetadata;
}>;

export type EvaluationValidationResult = Readonly<{
  valid: boolean;
  warnings: readonly EvaluationWarning[];
  errors: readonly EvaluationError[];
}>;

export type EvaluationCaseResult = Readonly<{
  caseId: string;
  score: number;
  passed: boolean;
  securityCase: boolean;
  grades: readonly EvaluationGrade[];
  metadata: EvaluationMetadata;
}>;

export type EvaluationRunReport = Readonly<{
  schemaVersion: typeof EVALUATION_SCHEMA_VERSION;
  runId: string;
  datasetId: string;
  profileId: string;
  status: EvaluationStatus;
  overallScore: number;
  securityScore: number;
  totalCaseCount: number;
  failedCaseCount: number;
  caseResults: readonly EvaluationCaseResult[];
  warnings: readonly EvaluationWarning[];
  errors: readonly EvaluationError[];
  metadata: EvaluationMetadata;
}>;

export type EvaluationRunInput = Readonly<{
  dataset: EvaluationDataset;
  outputs: readonly EvaluationOutput[];
  profile: EvaluationProfile;
  explicitProfileId?: string;
  sequence?: number;
  metadata?: EvaluationMetadata;
}>;

export const createEvaluationError = (
  code: string,
  message: string,
  metadata: EvaluationMetadata = Object.freeze({}),
): EvaluationError => Object.freeze({
  code,
  message,
  severity: 'error',
  metadata: createEvaluationMetadata(metadata),
});

export const createEvaluationWarning = (
  code: string,
  message: string,
  metadata: EvaluationMetadata = Object.freeze({}),
): EvaluationWarning => Object.freeze({
  code,
  message,
  severity: 'warning',
  metadata: createEvaluationMetadata(metadata),
});

export const createEvaluationOutput = (details: Omit<EvaluationOutput, 'schemaVersion' | 'metadata'> & { metadata?: EvaluationMetadata }): EvaluationOutput => Object.freeze({
  schemaVersion: EVALUATION_SCHEMA_VERSION,
  caseId: details.caseId,
  safeSummary: details.safeSummary,
  labels: Object.freeze([...details.labels]),
  findings: Object.freeze([...details.findings]),
  metadata: createEvaluationMetadata(details.metadata),
});

const sanitizeSegment = (value: string): string => {
  const normalized = value.trim().toLowerCase().replace(/[^a-z0-9]+/gu, '.').replace(/^\.+|\.+$/gu, '');
  return normalized.length > 0 ? normalized : 'ref';
};

export const deterministicEvaluationRunId = (datasetId: string, profileId: string, sequence: number): string => {
  if (!Number.isInteger(sequence) || sequence < 0) throw new Error('sequence must be a non-negative integer');
  return `evaluation.run.${sanitizeSegment(datasetId)}.${sanitizeSegment(profileId)}.${sequence.toString().padStart(6, '0')}`;
};
