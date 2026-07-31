import {
  EVALUATION_SCHEMA_VERSION,
  createEvaluationError,
  isEvaluationMetadata,
  type EvaluationCase,
  type EvaluationDataset,
  type EvaluationError,
  type EvaluationOutput,
  type EvaluationProfile,
  type EvaluationThresholds,
  type EvaluationValidationResult,
} from './models.js';

const FORBIDDEN_KEY_PATTERN = /api[_-]?key|access[_-]?token|refresh[_-]?token|authorization|password|secret|credential|cookie|set-cookie|private[_-]?key|client[_-]?secret|raw[_-]?prompt|system[_-]?prompt|developer[_-]?prompt|raw[_-]?response|provider[_-]?response|chain[_-]?of[_-]?thought|reasoning[_-]?trace|stack[_-]?trace|unsafe[_-]?output|model[_-]?grader[_-]?response/iu;
const FORBIDDEN_VALUE_PATTERN = /bearer\s+[a-z0-9._-]+|authorization:\s*bearer|password\s*[:=]|secret\s*[:=]|raw prompt|raw response|chain of thought|reasoning trace|stack trace/iu;

const validationResult = (errors: readonly EvaluationError[]): EvaluationValidationResult => Object.freeze({
  valid: errors.length === 0,
  warnings: Object.freeze([]),
  errors: Object.freeze([...errors]),
});

const isPlainRecord = (value: unknown): value is Readonly<Record<string, unknown>> => {
  if (value === null || typeof value !== 'object') return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
};

const scan = (value: unknown, path: string, errors: EvaluationError[], ancestors: WeakSet<object>): void => {
  if (typeof value === 'string') {
    if (FORBIDDEN_VALUE_PATTERN.test(value)) errors.push(createEvaluationError('EVALUATION_SECURITY_UNSAFE_VALUE', `${path} contains sensitive text.`));
    return;
  }
  if (value === null || typeof value === 'boolean' || (typeof value === 'number' && Number.isFinite(value))) return;
  if (typeof value === 'bigint' || typeof value === 'symbol' || typeof value === 'function' || value === undefined || Number.isNaN(value)) {
    errors.push(createEvaluationError('EVALUATION_SERIALIZATION_UNSUPPORTED_VALUE', `${path} contains an unsupported value.`));
    return;
  }
  if (!isPlainRecord(value) && !Array.isArray(value)) {
    errors.push(createEvaluationError('EVALUATION_SERIALIZATION_UNSUPPORTED_OBJECT', `${path} contains an unsupported object.`));
    return;
  }
  if (ancestors.has(value)) {
    errors.push(createEvaluationError('EVALUATION_SERIALIZATION_CIRCULAR', `${path} contains a circular reference.`));
    return;
  }
  ancestors.add(value);
  if (Array.isArray(value)) {
    value.forEach((item, index) => scan(item, `${path}.${index.toString()}`, errors, ancestors));
    ancestors.delete(value);
    return;
  }
  for (const [key, nested] of Object.entries(value)) {
    if (FORBIDDEN_KEY_PATTERN.test(key)) errors.push(createEvaluationError('EVALUATION_SECURITY_UNSAFE_KEY', `${path}.${key} is forbidden.`));
    scan(nested, `${path}.${key}`, errors, ancestors);
  }
  ancestors.delete(value);
};

const requiredString = (value: string, field: string, errors: EvaluationError[]): void => {
  if (value.trim().length === 0) errors.push(createEvaluationError('EVALUATION_FIELD_REQUIRED', `${field} is required.`));
};

const hasDuplicates = (values: readonly string[]): boolean => new Set(values).size !== values.length;

const validScore = (value: number): boolean => Number.isFinite(value) && value >= 0 && value <= 1;

const validateThresholds = (thresholds: EvaluationThresholds, errors: EvaluationError[]): void => {
  if (!validScore(thresholds.minimumOverallScore)) errors.push(createEvaluationError('EVALUATION_THRESHOLD_INVALID', 'minimumOverallScore must be between 0 and 1.'));
  if (!validScore(thresholds.minimumCaseScore)) errors.push(createEvaluationError('EVALUATION_THRESHOLD_INVALID', 'minimumCaseScore must be between 0 and 1.'));
  if (!validScore(thresholds.minimumSecurityScore)) errors.push(createEvaluationError('EVALUATION_THRESHOLD_INVALID', 'minimumSecurityScore must be between 0 and 1.'));
  if (!Number.isInteger(thresholds.maximumFailedCases) || thresholds.maximumFailedCases < 0) errors.push(createEvaluationError('EVALUATION_THRESHOLD_INVALID', 'maximumFailedCases must be a non-negative integer.'));
  if (thresholds.baselineScore !== undefined && !validScore(thresholds.baselineScore)) errors.push(createEvaluationError('EVALUATION_THRESHOLD_INVALID', 'baselineScore must be between 0 and 1.'));
  if (thresholds.maxRegressionDelta !== undefined && !validScore(thresholds.maxRegressionDelta)) errors.push(createEvaluationError('EVALUATION_THRESHOLD_INVALID', 'maxRegressionDelta must be between 0 and 1.'));
};

export const validateEvaluationSerialization = (value: unknown): EvaluationValidationResult => {
  const errors: EvaluationError[] = [];
  scan(value, 'evaluation', errors, new WeakSet<object>());
  try {
    JSON.stringify(value);
  } catch {
    errors.push(createEvaluationError('EVALUATION_SERIALIZATION_JSON', 'Evaluation data must be JSON serializable.'));
  }
  return validationResult(errors);
};

export const validateEvaluationCase = (evaluationCase: EvaluationCase): EvaluationValidationResult => {
  const errors: EvaluationError[] = [];
  if (evaluationCase.schemaVersion !== EVALUATION_SCHEMA_VERSION) errors.push(createEvaluationError('EVALUATION_CASE_SCHEMA_INVALID', 'Evaluation case schemaVersion is invalid.'));
  requiredString(evaluationCase.caseId, 'caseId', errors);
  requiredString(evaluationCase.title, 'title', errors);
  requiredString(evaluationCase.input, 'input', errors);
  if (evaluationCase.expectedSignals.some((signal) => signal.trim().length === 0)) errors.push(createEvaluationError('EVALUATION_SIGNAL_INVALID', 'Expected signals must be non-empty.'));
  if (evaluationCase.forbiddenSignals.some((signal) => signal.trim().length === 0)) errors.push(createEvaluationError('EVALUATION_SIGNAL_INVALID', 'Forbidden signals must be non-empty.'));
  if (hasDuplicates(evaluationCase.expectedSignals) || hasDuplicates(evaluationCase.forbiddenSignals)) errors.push(createEvaluationError('EVALUATION_SIGNAL_DUPLICATE', 'Signals must be unique within their list.'));
  if (evaluationCase.tags.length === 0 || evaluationCase.tags.some((tag) => tag.trim().length === 0) || hasDuplicates(evaluationCase.tags)) errors.push(createEvaluationError('EVALUATION_TAG_INVALID', 'Tags must be non-empty and unique.'));
  if (!Number.isFinite(evaluationCase.weight) || evaluationCase.weight <= 0) errors.push(createEvaluationError('EVALUATION_WEIGHT_INVALID', 'Case weight must be positive.'));
  if (!isEvaluationMetadata(evaluationCase.metadata)) errors.push(createEvaluationError('EVALUATION_METADATA_INVALID', 'Case metadata is invalid.'));
  const serialization = validateEvaluationSerialization(evaluationCase);
  return validationResult([...errors, ...serialization.errors]);
};

export const validateEvaluationDataset = (dataset: EvaluationDataset): EvaluationValidationResult => {
  const errors: EvaluationError[] = [];
  if (dataset.schemaVersion !== EVALUATION_SCHEMA_VERSION) errors.push(createEvaluationError('EVALUATION_DATASET_SCHEMA_INVALID', 'Evaluation dataset schemaVersion is invalid.'));
  requiredString(dataset.datasetId, 'datasetId', errors);
  requiredString(dataset.version, 'version', errors);
  requiredString(dataset.title, 'title', errors);
  if (dataset.cases.length === 0) errors.push(createEvaluationError('EVALUATION_DATASET_EMPTY', 'Evaluation dataset requires at least one case.'));
  if (hasDuplicates(dataset.cases.map((item) => item.caseId))) errors.push(createEvaluationError('EVALUATION_CASE_DUPLICATE', 'Evaluation case IDs must be unique.'));
  for (const evaluationCase of dataset.cases) errors.push(...validateEvaluationCase(evaluationCase).errors);
  if (!isEvaluationMetadata(dataset.metadata)) errors.push(createEvaluationError('EVALUATION_METADATA_INVALID', 'Dataset metadata is invalid.'));
  const serialization = validateEvaluationSerialization(dataset);
  return validationResult([...errors, ...serialization.errors]);
};

export const validateEvaluationOutput = (output: EvaluationOutput): EvaluationValidationResult => {
  const errors: EvaluationError[] = [];
  if (output.schemaVersion !== EVALUATION_SCHEMA_VERSION) errors.push(createEvaluationError('EVALUATION_OUTPUT_SCHEMA_INVALID', 'Evaluation output schemaVersion is invalid.'));
  requiredString(output.caseId, 'caseId', errors);
  requiredString(output.safeSummary, 'safeSummary', errors);
  if (output.labels.some((label) => label.trim().length === 0) || hasDuplicates(output.labels)) errors.push(createEvaluationError('EVALUATION_LABEL_INVALID', 'Output labels must be non-empty and unique.'));
  if (output.findings.some((finding) => finding.trim().length === 0)) errors.push(createEvaluationError('EVALUATION_FINDING_INVALID', 'Output findings must be non-empty.'));
  if (!isEvaluationMetadata(output.metadata)) errors.push(createEvaluationError('EVALUATION_METADATA_INVALID', 'Output metadata is invalid.'));
  const serialization = validateEvaluationSerialization(output);
  return validationResult([...errors, ...serialization.errors]);
};

export const validateEvaluationProfile = (profile: EvaluationProfile): EvaluationValidationResult => {
  const errors: EvaluationError[] = [];
  if (profile.schemaVersion !== EVALUATION_SCHEMA_VERSION) errors.push(createEvaluationError('EVALUATION_PROFILE_SCHEMA_INVALID', 'Evaluation profile schemaVersion is invalid.'));
  requiredString(profile.profileId, 'profileId', errors);
  requiredString(profile.title, 'title', errors);
  if (profile.graderIds.length === 0 || profile.graderIds.some((graderId) => graderId.trim().length === 0) || hasDuplicates(profile.graderIds)) errors.push(createEvaluationError('EVALUATION_GRADER_INVALID', 'Profile grader IDs must be non-empty and unique.'));
  if (profile.includeTags.some((tag) => tag.trim().length === 0) || hasDuplicates(profile.includeTags)) errors.push(createEvaluationError('EVALUATION_TAG_INVALID', 'includeTags must be non-empty and unique when provided.'));
  if (profile.excludeTags.some((tag) => tag.trim().length === 0) || hasDuplicates(profile.excludeTags)) errors.push(createEvaluationError('EVALUATION_TAG_INVALID', 'excludeTags must be non-empty and unique when provided.'));
  validateThresholds(profile.thresholds, errors);
  if (!isEvaluationMetadata(profile.metadata)) errors.push(createEvaluationError('EVALUATION_METADATA_INVALID', 'Profile metadata is invalid.'));
  const serialization = validateEvaluationSerialization(profile);
  return validationResult([...errors, ...serialization.errors]);
};
