import {
  HUMAN_APPROVAL_SCHEMA_VERSION,
  createHumanApprovalError,
  isHumanApprovalActionType,
  isHumanApprovalMetadata,
  isHumanApprovalRiskLevel,
  isHumanApprovalStatus,
  type HumanApprovalAction,
  type HumanApprovalError,
  type HumanApprovalPolicy,
  type HumanApprovalRecord,
  type HumanApprovalRequest,
} from './human-approval-models.js';

export type HumanApprovalValidationResult = Readonly<{
  valid: boolean;
  errors: readonly HumanApprovalError[];
}>;

const ISO_TIMESTAMP_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/u;
const FORBIDDEN_KEY_PATTERN = /api[_-]?key|access[_-]?token|refresh[_-]?token|authorization|password|credential|cookie|private[_-]?key|client[_-]?secret|raw[_-]?prompt|system[_-]?prompt|developer[_-]?prompt|raw[_-]?response|provider[_-]?response|chain[_-]?of[_-]?thought|reasoning[_-]?trace/iu;
const FORBIDDEN_VALUE_PATTERN = /bearer\s+[a-z0-9._-]+|authorization:\s*bearer|password\s*[:=]|secret\s*[:=]|raw prompt|raw response|chain of thought|reasoning trace/iu;

const validationResult = (errors: readonly HumanApprovalError[]): HumanApprovalValidationResult => Object.freeze({
  valid: errors.length === 0,
  errors: Object.freeze([...errors]),
});

const isStrictIsoTimestamp = (value: unknown): value is string => {
  if (typeof value !== 'string' || !ISO_TIMESTAMP_PATTERN.test(value)) return false;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString() === value;
};

const isNonEmptyString = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;

const isPositiveInteger = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value > 0;

const isPlainRecord = (value: unknown): value is Readonly<Record<string, unknown>> => {
  if (value === null || typeof value !== 'object') return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
};

const scan = (value: unknown, path: string, errors: HumanApprovalError[], ancestors: WeakSet<object>): void => {
  if (typeof value === 'string') {
    if (FORBIDDEN_VALUE_PATTERN.test(value)) errors.push(createHumanApprovalError('HUMAN_APPROVAL_SECURITY_UNSAFE_VALUE', `${path} contains sensitive text.`));
    return;
  }
  if (value === null || typeof value === 'boolean' || (typeof value === 'number' && Number.isFinite(value))) return;
  if (typeof value === 'bigint' || typeof value === 'symbol' || typeof value === 'function' || value === undefined || Number.isNaN(value)) {
    errors.push(createHumanApprovalError('HUMAN_APPROVAL_SERIALIZATION_UNSUPPORTED_VALUE', `${path} contains an unsupported value.`));
    return;
  }
  if (!isPlainRecord(value) && !Array.isArray(value)) {
    errors.push(createHumanApprovalError('HUMAN_APPROVAL_SERIALIZATION_UNSUPPORTED_OBJECT', `${path} contains an unsupported object.`));
    return;
  }
  if (ancestors.has(value)) {
    errors.push(createHumanApprovalError('HUMAN_APPROVAL_SERIALIZATION_CIRCULAR', `${path} contains a circular reference.`));
    return;
  }
  ancestors.add(value);
  if (Array.isArray(value)) {
    value.forEach((item, index) => scan(item, `${path}.${index.toString()}`, errors, ancestors));
    ancestors.delete(value);
    return;
  }
  for (const [key, nested] of Object.entries(value)) {
    if (FORBIDDEN_KEY_PATTERN.test(key)) errors.push(createHumanApprovalError('HUMAN_APPROVAL_SECURITY_UNSAFE_KEY', `${path}.${key} is forbidden.`));
    scan(nested, `${path}.${key}`, errors, ancestors);
  }
  ancestors.delete(value);
};

export const validateHumanApprovalSerialization = (value: unknown): HumanApprovalValidationResult => {
  const errors: HumanApprovalError[] = [];
  scan(value, 'approval', errors, new WeakSet<object>());
  try {
    JSON.stringify(value);
  } catch {
    errors.push(createHumanApprovalError('HUMAN_APPROVAL_SERIALIZATION_JSON', 'Approval data must be JSON serializable.'));
  }
  return validationResult(errors);
};

const validateAction = (action: HumanApprovalAction, errors: HumanApprovalError[]): void => {
  if (!isNonEmptyString(action.actionId)) errors.push(createHumanApprovalError('HUMAN_APPROVAL_FIELD_REQUIRED', 'actionId is required.'));
  if (!isHumanApprovalActionType(action.actionType)) errors.push(createHumanApprovalError('HUMAN_APPROVAL_ACTION_TYPE_INVALID', 'Approval action type is invalid.'));
  if (!isNonEmptyString(action.title)) errors.push(createHumanApprovalError('HUMAN_APPROVAL_FIELD_REQUIRED', 'title is required.'));
  if (!isNonEmptyString(action.safeSummary)) errors.push(createHumanApprovalError('HUMAN_APPROVAL_FIELD_REQUIRED', 'safeSummary is required.'));
  if (!Array.isArray(action.resourceRefs) || action.resourceRefs.some((ref) => !isNonEmptyString(ref))) errors.push(createHumanApprovalError('HUMAN_APPROVAL_RESOURCE_INVALID', 'resourceRefs must contain non-empty strings.'));
  if (!isNonEmptyString(action.preview)) errors.push(createHumanApprovalError('HUMAN_APPROVAL_FIELD_REQUIRED', 'preview is required.'));
  if (!isHumanApprovalRiskLevel(action.riskLevel)) errors.push(createHumanApprovalError('HUMAN_APPROVAL_RISK_INVALID', 'Approval risk level is invalid.'));
  if (!isNonEmptyString(action.requestedBy)) errors.push(createHumanApprovalError('HUMAN_APPROVAL_FIELD_REQUIRED', 'requestedBy is required.'));
  if (!isHumanApprovalMetadata(action.metadata)) errors.push(createHumanApprovalError('HUMAN_APPROVAL_METADATA_INVALID', 'Approval action metadata is invalid.'));
};

export const validateHumanApprovalPolicy = (policy: HumanApprovalPolicy): HumanApprovalValidationResult => {
  const errors: HumanApprovalError[] = [];
  if (policy.schemaVersion !== HUMAN_APPROVAL_SCHEMA_VERSION) errors.push(createHumanApprovalError('HUMAN_APPROVAL_SCHEMA_INVALID', 'Approval policy schemaVersion is invalid.'));
  if (!isNonEmptyString(policy.policyId)) errors.push(createHumanApprovalError('HUMAN_APPROVAL_FIELD_REQUIRED', 'policyId is required.'));
  if (!Array.isArray(policy.approvalRequiredActionTypes) || policy.approvalRequiredActionTypes.some((type) => !isHumanApprovalActionType(type))) errors.push(createHumanApprovalError('HUMAN_APPROVAL_ACTION_TYPE_INVALID', 'Approval policy contains invalid action types.'));
  if (!isHumanApprovalRiskLevel(policy.maximumAutomaticRisk)) errors.push(createHumanApprovalError('HUMAN_APPROVAL_RISK_INVALID', 'maximumAutomaticRisk is invalid.'));
  if (!isPositiveInteger(policy.approvalExpiresInMs)) errors.push(createHumanApprovalError('HUMAN_APPROVAL_EXPIRY_INVALID', 'approvalExpiresInMs must be a positive integer.'));
  if (!isHumanApprovalMetadata(policy.metadata)) errors.push(createHumanApprovalError('HUMAN_APPROVAL_METADATA_INVALID', 'Approval policy metadata is invalid.'));
  const serialization = validateHumanApprovalSerialization(policy);
  return validationResult([...errors, ...serialization.errors]);
};

export const validateHumanApprovalRequest = (request: HumanApprovalRequest): HumanApprovalValidationResult => {
  const errors: HumanApprovalError[] = [];
  if (!isNonEmptyString(request.requestId)) errors.push(createHumanApprovalError('HUMAN_APPROVAL_FIELD_REQUIRED', 'requestId is required.'));
  validateAction(request.action, errors);
  if (!isStrictIsoTimestamp(request.timestamp)) errors.push(createHumanApprovalError('HUMAN_APPROVAL_TIMESTAMP_INVALID', 'timestamp must be a canonical ISO timestamp.'));
  if (!isHumanApprovalMetadata(request.metadata)) errors.push(createHumanApprovalError('HUMAN_APPROVAL_METADATA_INVALID', 'Approval request metadata is invalid.'));
  const serialization = validateHumanApprovalSerialization(request);
  return validationResult([...errors, ...serialization.errors]);
};

export const validateHumanApprovalRecord = (record: HumanApprovalRecord): HumanApprovalValidationResult => {
  const errors: HumanApprovalError[] = [];
  if (record.schemaVersion !== HUMAN_APPROVAL_SCHEMA_VERSION) errors.push(createHumanApprovalError('HUMAN_APPROVAL_SCHEMA_INVALID', 'Approval record schemaVersion is invalid.'));
  if (!isNonEmptyString(record.approvalId)) errors.push(createHumanApprovalError('HUMAN_APPROVAL_FIELD_REQUIRED', 'approvalId is required.'));
  if (!isNonEmptyString(record.requestId)) errors.push(createHumanApprovalError('HUMAN_APPROVAL_FIELD_REQUIRED', 'requestId is required.'));
  validateAction(record.action, errors);
  if (!isNonEmptyString(record.actionFingerprint)) errors.push(createHumanApprovalError('HUMAN_APPROVAL_FINGERPRINT_INVALID', 'actionFingerprint is required.'));
  if (!isHumanApprovalStatus(record.status)) errors.push(createHumanApprovalError('HUMAN_APPROVAL_STATUS_INVALID', 'Approval status is invalid.'));
  if (typeof record.requiresApproval !== 'boolean') errors.push(createHumanApprovalError('HUMAN_APPROVAL_POLICY_INVALID', 'requiresApproval must be boolean.'));
  if (!isStrictIsoTimestamp(record.requestedAt) || !isStrictIsoTimestamp(record.expiresAt)) errors.push(createHumanApprovalError('HUMAN_APPROVAL_TIMESTAMP_INVALID', 'requestedAt and expiresAt must be canonical ISO timestamps.'));
  if (isStrictIsoTimestamp(record.requestedAt) && isStrictIsoTimestamp(record.expiresAt) && Date.parse(record.expiresAt) <= Date.parse(record.requestedAt)) errors.push(createHumanApprovalError('HUMAN_APPROVAL_EXPIRY_INVALID', 'expiresAt must be later than requestedAt.'));
  if (record.status === 'approved' && (record.approvedBy === undefined || record.approvedAt === undefined)) errors.push(createHumanApprovalError('HUMAN_APPROVAL_APPROVER_REQUIRED', 'Approved records require approvedBy and approvedAt.'));
  if (record.status === 'rejected' && (record.rejectedBy === undefined || record.rejectedAt === undefined || record.rejectionReason === undefined)) errors.push(createHumanApprovalError('HUMAN_APPROVAL_REJECTION_INVALID', 'Rejected records require rejection metadata.'));
  if (record.status === 'revoked' && (record.revokedBy === undefined || record.revokedAt === undefined || record.revokeReason === undefined)) errors.push(createHumanApprovalError('HUMAN_APPROVAL_REVOCATION_INVALID', 'Revoked records require revocation metadata.'));
  if (record.status === 'committed' && record.committedAt === undefined) errors.push(createHumanApprovalError('HUMAN_APPROVAL_COMMIT_INVALID', 'Committed records require committedAt.'));
  for (const timestamp of [record.approvedAt, record.rejectedAt, record.revokedAt, record.committedAt]) if (timestamp !== undefined && !isStrictIsoTimestamp(timestamp)) errors.push(createHumanApprovalError('HUMAN_APPROVAL_TIMESTAMP_INVALID', 'Lifecycle timestamps must be canonical ISO timestamps.'));
  if (!isHumanApprovalMetadata(record.metadata)) errors.push(createHumanApprovalError('HUMAN_APPROVAL_METADATA_INVALID', 'Approval record metadata is invalid.'));
  const serialization = validateHumanApprovalSerialization(record);
  return validationResult([...errors, ...serialization.errors]);
};
