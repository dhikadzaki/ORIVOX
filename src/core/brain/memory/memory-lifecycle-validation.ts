import {
  MEMORY_LIFECYCLE_SCHEMA_VERSION,
  createMemoryLifecycleError,
  isMemoryMetadata,
  isMemoryRecordStatus,
  isMemoryRecordType,
  isMemorySensitivity,
  isMemorySourceKind,
  isMemoryVerificationStatus,
  type MemoryLifecycleError,
  type MemoryLifecycleResult,
  type MemoryLifecycleQuery,
  type MemoryRecord,
  type MemorySource,
} from './memory-lifecycle-models.js';

export type MemoryLifecycleValidationResult = Readonly<{
  valid: boolean;
  errors: readonly MemoryLifecycleError[];
}>;

const FORBIDDEN_KEY_PATTERN = /api[_-]?key|access[_-]?token|refresh[_-]?token|authorization|password|credential|cookie|set-cookie|private[_-]?key|client[_-]?secret|raw[_-]?prompt|system[_-]?prompt|developer[_-]?prompt|raw[_-]?response|provider[_-]?response|chain[_-]?of[_-]?thought|reasoning[_-]?trace|stack[_-]?trace|unsafe[_-]?output/iu;
const FORBIDDEN_VALUE_PATTERN = /bearer\s+[a-z0-9._-]+|authorization:\s*bearer|password\s*[:=]|secret\s*[:=]|raw prompt|raw response|chain of thought|reasoning trace|stack trace/iu;

const validationResult = (errors: readonly MemoryLifecycleError[]): MemoryLifecycleValidationResult => Object.freeze({
  valid: errors.length === 0,
  errors: Object.freeze([...errors]),
});

const isPlainRecord = (value: unknown): value is Readonly<Record<string, unknown>> => {
  if (value === null || typeof value !== 'object') return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
};

const scan = (value: unknown, path: string, errors: MemoryLifecycleError[], ancestors: WeakSet<object>): void => {
  if (typeof value === 'string') {
    if (FORBIDDEN_VALUE_PATTERN.test(value)) errors.push(createMemoryLifecycleError('MEMORY_SECURITY_UNSAFE_VALUE', `${path} contains sensitive text.`));
    return;
  }
  if (value === null || typeof value === 'boolean' || (typeof value === 'number' && Number.isFinite(value))) return;
  if (typeof value === 'bigint' || typeof value === 'symbol' || typeof value === 'function' || value === undefined || Number.isNaN(value)) {
    errors.push(createMemoryLifecycleError('MEMORY_SERIALIZATION_UNSUPPORTED_VALUE', `${path} contains an unsupported value.`));
    return;
  }
  if (!isPlainRecord(value) && !Array.isArray(value)) {
    errors.push(createMemoryLifecycleError('MEMORY_SERIALIZATION_UNSUPPORTED_OBJECT', `${path} contains an unsupported object.`));
    return;
  }
  if (ancestors.has(value)) {
    errors.push(createMemoryLifecycleError('MEMORY_SERIALIZATION_CIRCULAR', `${path} contains a circular reference.`));
    return;
  }
  ancestors.add(value);
  if (Array.isArray(value)) {
    value.forEach((item, index) => scan(item, `${path}.${index.toString()}`, errors, ancestors));
    ancestors.delete(value);
    return;
  }
  for (const [key, nested] of Object.entries(value)) {
    if (FORBIDDEN_KEY_PATTERN.test(key)) errors.push(createMemoryLifecycleError('MEMORY_SECURITY_UNSAFE_KEY', `${path}.${key} is forbidden.`));
    scan(nested, `${path}.${key}`, errors, ancestors);
  }
  ancestors.delete(value);
};

const requiredString = (value: string | undefined, field: string, errors: MemoryLifecycleError[]): void => {
  if (value === undefined || value.trim().length === 0) errors.push(createMemoryLifecycleError('MEMORY_FIELD_REQUIRED', `${field} is required.`));
};

const ISO_TIMESTAMP_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/u;

const isStrictIsoTimestamp = (value: unknown): value is string => {
  if (typeof value !== 'string' || !ISO_TIMESTAMP_PATTERN.test(value)) return false;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString() === value;
};

const requiredTimestamp = (value: string | undefined, field: string, errors: MemoryLifecycleError[]): void => {
  requiredString(value, field, errors);
  if (value !== undefined && !isStrictIsoTimestamp(value)) errors.push(createMemoryLifecycleError('MEMORY_TIMESTAMP_INVALID', `${field} must be a canonical ISO timestamp.`));
};

const optionalTimestamp = (value: string | undefined, field: string, errors: MemoryLifecycleError[]): void => {
  if (value !== undefined && !isStrictIsoTimestamp(value)) errors.push(createMemoryLifecycleError('MEMORY_TIMESTAMP_INVALID', `${field} must be a canonical ISO timestamp.`));
};

const uniqueStrings = (values: readonly string[]): boolean => new Set(values).size === values.length;

export const validateMemorySerialization = (value: unknown): MemoryLifecycleValidationResult => {
  const errors: MemoryLifecycleError[] = [];
  scan(value, 'memory', errors, new WeakSet<object>());
  try {
    JSON.stringify(value);
  } catch {
    errors.push(createMemoryLifecycleError('MEMORY_SERIALIZATION_JSON', 'Memory data must be JSON serializable.'));
  }
  return validationResult(errors);
};

export const validateMemorySource = (source: MemorySource): MemoryLifecycleValidationResult => {
  const errors: MemoryLifecycleError[] = [];
  requiredString(source.sourceId, 'sourceId', errors);
  requiredString(source.ref, 'source.ref', errors);
  if (!isMemorySourceKind(source.kind)) errors.push(createMemoryLifecycleError('MEMORY_SOURCE_KIND_INVALID', 'Memory source kind is invalid.'));
  if (!isMemoryMetadata(source.metadata)) errors.push(createMemoryLifecycleError('MEMORY_METADATA_INVALID', 'Memory source metadata is invalid.'));
  const serialization = validateMemorySerialization(source);
  return validationResult([...errors, ...serialization.errors]);
};

export const validateMemoryRecord = (record: MemoryRecord): MemoryLifecycleValidationResult => {
  const errors: MemoryLifecycleError[] = [];
  if (record.schemaVersion !== MEMORY_LIFECYCLE_SCHEMA_VERSION) errors.push(createMemoryLifecycleError('MEMORY_SCHEMA_VERSION_INVALID', 'Memory record schemaVersion is invalid.'));
  requiredString(record.recordId, 'recordId', errors);
  requiredString(record.content, 'content', errors);
  requiredTimestamp(record.createdAt, 'createdAt', errors);
  requiredTimestamp(record.updatedAt, 'updatedAt', errors);
  optionalTimestamp(record.expiresAt, 'expiresAt', errors);
  optionalTimestamp(record.deletedAt, 'deletedAt', errors);
  if (isStrictIsoTimestamp(record.createdAt) && isStrictIsoTimestamp(record.updatedAt) && Date.parse(record.updatedAt) < Date.parse(record.createdAt)) errors.push(createMemoryLifecycleError('MEMORY_TIMESTAMP_ORDER_INVALID', 'updatedAt must not precede createdAt.'));
  if (isStrictIsoTimestamp(record.createdAt) && isStrictIsoTimestamp(record.expiresAt) && Date.parse(record.expiresAt) <= Date.parse(record.createdAt)) errors.push(createMemoryLifecycleError('MEMORY_EXPIRATION_INVALID', 'expiresAt must be later than createdAt.'));
  if (isStrictIsoTimestamp(record.createdAt) && isStrictIsoTimestamp(record.deletedAt) && Date.parse(record.deletedAt) < Date.parse(record.createdAt)) errors.push(createMemoryLifecycleError('MEMORY_TIMESTAMP_ORDER_INVALID', 'deletedAt must not precede createdAt.'));
  if (!isMemoryRecordType(record.type)) errors.push(createMemoryLifecycleError('MEMORY_TYPE_INVALID', 'Memory record type is invalid.'));
  if (!isMemoryRecordStatus(record.status)) errors.push(createMemoryLifecycleError('MEMORY_STATUS_INVALID', 'Memory record status is invalid.'));
  if (!isMemorySensitivity(record.sensitivity)) errors.push(createMemoryLifecycleError('MEMORY_SENSITIVITY_INVALID', 'Memory sensitivity is invalid.'));
  if (!isMemoryVerificationStatus(record.verification)) errors.push(createMemoryLifecycleError('MEMORY_VERIFICATION_INVALID', 'Memory verification status is invalid.'));
  if (!Number.isInteger(record.version) || record.version < 1) errors.push(createMemoryLifecycleError('MEMORY_VERSION_INVALID', 'Memory version must be a positive integer.'));
  if (!Number.isFinite(record.confidence) || record.confidence < 0 || record.confidence > 1) errors.push(createMemoryLifecycleError('MEMORY_CONFIDENCE_INVALID', 'Memory confidence must be between 0 and 1.'));
  if (record.tags.some((tag) => tag.trim().length === 0) || !uniqueStrings(record.tags)) errors.push(createMemoryLifecycleError('MEMORY_TAG_INVALID', 'Memory tags must be non-empty and unique.'));
  if (record.status === 'deleted' && (record.deletedAt === undefined || record.deletionReason === undefined)) errors.push(createMemoryLifecycleError('MEMORY_DELETION_INVALID', 'Deleted memory records require deletedAt and deletionReason.'));
  if (record.status === 'superseded' && record.supersededByRecordId === undefined) errors.push(createMemoryLifecycleError('MEMORY_SUPERSESSION_INVALID', 'Superseded memory records require supersededByRecordId.'));
  if (!isMemoryMetadata(record.metadata)) errors.push(createMemoryLifecycleError('MEMORY_METADATA_INVALID', 'Memory metadata is invalid.'));
  const source = validateMemorySource(record.source);
  const serialization = validateMemorySerialization(record);
  return validationResult([...errors, ...source.errors, ...serialization.errors]);
};

export const validateMemoryQuery = (query: MemoryLifecycleQuery): MemoryLifecycleValidationResult => {
  const errors: MemoryLifecycleError[] = [];
  for (const type of query.types ?? []) if (!isMemoryRecordType(type)) errors.push(createMemoryLifecycleError('MEMORY_TYPE_INVALID', 'Memory query type is invalid.'));
  for (const status of query.statuses ?? []) if (!isMemoryRecordStatus(status)) errors.push(createMemoryLifecycleError('MEMORY_STATUS_INVALID', 'Memory query status is invalid.'));
  for (const tag of query.tags ?? []) if (tag.trim().length === 0) errors.push(createMemoryLifecycleError('MEMORY_TAG_INVALID', 'Memory query tags must be non-empty.'));
  for (const keyword of query.keywords ?? []) if (keyword.trim().length === 0) errors.push(createMemoryLifecycleError('MEMORY_QUERY_INVALID', 'Memory query keywords must be non-empty.'));
  if (query.maxSensitivity !== undefined && !isMemorySensitivity(query.maxSensitivity)) errors.push(createMemoryLifecycleError('MEMORY_SENSITIVITY_INVALID', 'Memory max sensitivity is invalid.'));
  optionalTimestamp(query.now, 'query.now', errors);
  if (query.limit !== undefined && (!Number.isInteger(query.limit) || query.limit <= 0)) errors.push(createMemoryLifecycleError('MEMORY_QUERY_LIMIT_INVALID', 'Memory query limit must be a positive integer.'));
  const serialization = validateMemorySerialization(query);
  return validationResult([...errors, ...serialization.errors]);
};

export const memoryValidationFailure = <TValue>(errors: readonly MemoryLifecycleError[]): MemoryLifecycleResult<TValue> => Object.freeze({
  ok: false,
  values: Object.freeze([]),
  warnings: Object.freeze([]),
  errors: Object.freeze([...errors]),
  auditEvents: Object.freeze([]),
  metadata: Object.freeze({}),
});
