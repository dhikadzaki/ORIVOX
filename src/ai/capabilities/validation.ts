import {
  CAPABILITY_SCHEMA_VERSION,
  createCapabilityError,
  isCapabilityMetadata,
  isCapabilityPermission,
  isCapabilityRiskLevel,
  isCapabilityScope,
  isCapabilityToolResultStatus,
  type CapabilityContract,
  type CapabilityError,
  type CapabilityGrant,
  type CapabilityLimits,
  type CapabilityPolicy,
  type CapabilityRequest,
  type CapabilityToolResultEnvelope,
  type CapabilityValidationResult,
} from './models.js';

const FORBIDDEN_KEY_PATTERN = /api[_-]?key|access[_-]?token|refresh[_-]?token|authorization|password|secret|credential|cookie|set-cookie|private[_-]?key|client[_-]?secret|raw[_-]?prompt|system[_-]?prompt|developer[_-]?prompt|raw[_-]?response|provider[_-]?response|chain[_-]?of[_-]?thought|reasoning[_-]?trace|stack[_-]?trace|unsafe[_-]?output|shell[_-]?command|network[_-]?request|adapter[_-]?internals/iu;
const FORBIDDEN_VALUE_PATTERN = /bearer\s+[a-z0-9._-]+|authorization:\s*bearer|password\s*[:=]|secret\s*[:=]|raw prompt|raw response|chain of thought|reasoning trace|stack trace/iu;

const validationResult = (errors: readonly CapabilityError[]): CapabilityValidationResult => Object.freeze({
  valid: errors.length === 0,
  warnings: Object.freeze([]),
  errors: Object.freeze([...errors]),
});

const isPlainRecord = (value: unknown): value is Readonly<Record<string, unknown>> => {
  if (value === null || typeof value !== 'object') return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
};

const scan = (value: unknown, path: string, errors: CapabilityError[], ancestors: WeakSet<object>): void => {
  if (typeof value === 'string') {
    if (FORBIDDEN_VALUE_PATTERN.test(value)) errors.push(createCapabilityError('CAPABILITY_SECURITY_UNSAFE_VALUE', `${path} contains sensitive text.`));
    return;
  }
  if (value === null || typeof value === 'boolean' || (typeof value === 'number' && Number.isFinite(value))) return;
  if (typeof value === 'bigint' || typeof value === 'symbol' || typeof value === 'function' || value === undefined || Number.isNaN(value)) {
    errors.push(createCapabilityError('CAPABILITY_SERIALIZATION_UNSUPPORTED_VALUE', `${path} contains an unsupported value.`));
    return;
  }
  if (!isPlainRecord(value) && !Array.isArray(value)) {
    errors.push(createCapabilityError('CAPABILITY_SERIALIZATION_UNSUPPORTED_OBJECT', `${path} contains an unsupported object.`));
    return;
  }
  if (ancestors.has(value)) {
    errors.push(createCapabilityError('CAPABILITY_SERIALIZATION_CIRCULAR', `${path} contains a circular reference.`));
    return;
  }
  ancestors.add(value);
  if (Array.isArray(value)) {
    value.forEach((item, index) => scan(item, `${path}.${index.toString()}`, errors, ancestors));
    ancestors.delete(value);
    return;
  }
  for (const [key, nested] of Object.entries(value)) {
    if (FORBIDDEN_KEY_PATTERN.test(key)) errors.push(createCapabilityError('CAPABILITY_SECURITY_UNSAFE_KEY', `${path}.${key} is forbidden.`));
    scan(nested, `${path}.${key}`, errors, ancestors);
  }
  ancestors.delete(value);
};

const requiredString = (value: string, field: string, errors: CapabilityError[]): void => {
  if (value.trim().length === 0) errors.push(createCapabilityError('CAPABILITY_FIELD_REQUIRED', `${field} is required.`));
};

const hasDuplicates = (values: readonly string[]): boolean => new Set(values).size !== values.length;

const validateLimits = (limits: CapabilityLimits, path: string, errors: CapabilityError[]): void => {
  for (const [field, value] of Object.entries(limits)) {
    if (value !== undefined && (!Number.isInteger(value) || value <= 0)) errors.push(createCapabilityError('CAPABILITY_LIMIT_INVALID', `${path}.${field} must be a positive integer.`));
  }
};

const validateGrant = (grant: CapabilityGrant, errors: CapabilityError[]): void => {
  requiredString(grant.grantId, 'grantId', errors);
  requiredString(grant.capabilityId, 'grant.capabilityId', errors);
  if (grant.permissions.length === 0) errors.push(createCapabilityError('CAPABILITY_GRANT_PERMISSION_REQUIRED', 'Grant requires at least one permission.'));
  if (hasDuplicates(grant.permissions)) errors.push(createCapabilityError('CAPABILITY_GRANT_PERMISSION_DUPLICATE', 'Grant permissions must be unique.'));
  for (const permission of grant.permissions) if (!isCapabilityPermission(permission)) errors.push(createCapabilityError('CAPABILITY_PERMISSION_INVALID', 'Grant permission is invalid.'));
  if (grant.scopes.length === 0) errors.push(createCapabilityError('CAPABILITY_GRANT_SCOPE_REQUIRED', 'Grant requires at least one scope.'));
  if (hasDuplicates(grant.scopes)) errors.push(createCapabilityError('CAPABILITY_GRANT_SCOPE_DUPLICATE', 'Grant scopes must be unique.'));
  for (const scope of grant.scopes) if (!isCapabilityScope(scope)) errors.push(createCapabilityError('CAPABILITY_SCOPE_INVALID', 'Grant scope is invalid.'));
  if (!isCapabilityRiskLevel(grant.maxRiskLevel)) errors.push(createCapabilityError('CAPABILITY_RISK_INVALID', 'Grant max risk is invalid.'));
  if (!isCapabilityMetadata(grant.metadata)) errors.push(createCapabilityError('CAPABILITY_METADATA_INVALID', 'Grant metadata is invalid.'));
  validateLimits(grant.limits, 'grant.limits', errors);
};

export const validateCapabilitySerialization = (value: unknown): CapabilityValidationResult => {
  const errors: CapabilityError[] = [];
  scan(value, 'capability', errors, new WeakSet<object>());
  try {
    JSON.stringify(value);
  } catch {
    errors.push(createCapabilityError('CAPABILITY_SERIALIZATION_JSON', 'Capability data must be JSON serializable.'));
  }
  return validationResult(errors);
};

export const validateCapabilityContract = (contract: CapabilityContract): CapabilityValidationResult => {
  const errors: CapabilityError[] = [];
  if (contract.schemaVersion !== CAPABILITY_SCHEMA_VERSION) errors.push(createCapabilityError('CAPABILITY_SCHEMA_VERSION_INVALID', 'Capability contract schemaVersion is invalid.'));
  requiredString(contract.capabilityId, 'capabilityId', errors);
  requiredString(contract.title, 'title', errors);
  requiredString(contract.description, 'description', errors);
  if (!isCapabilityRiskLevel(contract.riskLevel)) errors.push(createCapabilityError('CAPABILITY_RISK_INVALID', 'Capability risk level is invalid.'));
  if (contract.allowedScopes.length === 0) errors.push(createCapabilityError('CAPABILITY_SCOPE_REQUIRED', 'Capability requires at least one allowed scope.'));
  if (hasDuplicates(contract.allowedScopes)) errors.push(createCapabilityError('CAPABILITY_SCOPE_DUPLICATE', 'Allowed scopes must be unique.'));
  for (const scope of contract.allowedScopes) if (!isCapabilityScope(scope)) errors.push(createCapabilityError('CAPABILITY_SCOPE_INVALID', 'Capability scope is invalid.'));
  if (contract.permissions.length === 0) errors.push(createCapabilityError('CAPABILITY_PERMISSION_REQUIRED', 'Capability requires at least one permission.'));
  if (hasDuplicates(contract.permissions)) errors.push(createCapabilityError('CAPABILITY_PERMISSION_DUPLICATE', 'Capability permissions must be unique.'));
  for (const permission of contract.permissions) if (!isCapabilityPermission(permission)) errors.push(createCapabilityError('CAPABILITY_PERMISSION_INVALID', 'Capability permission is invalid.'));
  if (contract.outputTrustBoundary !== 'untrusted') errors.push(createCapabilityError('CAPABILITY_OUTPUT_TRUST_INVALID', 'Capability output trust boundary must be untrusted.'));
  if (!isCapabilityMetadata(contract.metadata)) errors.push(createCapabilityError('CAPABILITY_METADATA_INVALID', 'Capability metadata is invalid.'));
  validateLimits(contract.limits, 'contract.limits', errors);
  const serialization = validateCapabilitySerialization(contract);
  return validationResult([...errors, ...serialization.errors]);
};

export const validateCapabilityPolicy = (policy: CapabilityPolicy): CapabilityValidationResult => {
  const errors: CapabilityError[] = [];
  if (policy.schemaVersion !== CAPABILITY_SCHEMA_VERSION) errors.push(createCapabilityError('CAPABILITY_POLICY_SCHEMA_INVALID', 'Capability policy schemaVersion is invalid.'));
  requiredString(policy.policyId, 'policyId', errors);
  if (policy.defaultDecision !== 'deny') errors.push(createCapabilityError('CAPABILITY_POLICY_DEFAULT_DENY_REQUIRED', 'Capability policy must be deny-by-default.'));
  if (!isCapabilityRiskLevel(policy.maximumAutomaticRisk)) errors.push(createCapabilityError('CAPABILITY_POLICY_RISK_INVALID', 'Policy maximum automatic risk is invalid.'));
  if (!isCapabilityRiskLevel(policy.maximumAllowedRisk)) errors.push(createCapabilityError('CAPABILITY_POLICY_RISK_INVALID', 'Policy maximum allowed risk is invalid.'));
  if (hasDuplicates(policy.forbiddenPermissions)) errors.push(createCapabilityError('CAPABILITY_POLICY_FORBIDDEN_DUPLICATE', 'Forbidden permissions must be unique.'));
  for (const permission of policy.forbiddenPermissions) if (!isCapabilityPermission(permission)) errors.push(createCapabilityError('CAPABILITY_PERMISSION_INVALID', 'Forbidden permission is invalid.'));
  for (const grant of policy.grants) validateGrant(grant, errors);
  if (hasDuplicates(policy.grants.map((grant) => grant.grantId))) errors.push(createCapabilityError('CAPABILITY_GRANT_DUPLICATE', 'Grant IDs must be unique.'));
  if (!isCapabilityMetadata(policy.metadata)) errors.push(createCapabilityError('CAPABILITY_METADATA_INVALID', 'Policy metadata is invalid.'));
  const serialization = validateCapabilitySerialization(policy);
  return validationResult([...errors, ...serialization.errors]);
};

export const validateCapabilityRequest = (request: CapabilityRequest): CapabilityValidationResult => {
  const errors: CapabilityError[] = [];
  if (request.schemaVersion !== CAPABILITY_SCHEMA_VERSION) errors.push(createCapabilityError('CAPABILITY_REQUEST_SCHEMA_INVALID', 'Capability request schemaVersion is invalid.'));
  requiredString(request.requestId, 'requestId', errors);
  requiredString(request.subjectId, 'subjectId', errors);
  requiredString(request.capabilityId, 'capabilityId', errors);
  requiredString(request.intent, 'intent', errors);
  requiredString(request.requestedAt, 'requestedAt', errors);
  if (request.requestedPermissions.length === 0) errors.push(createCapabilityError('CAPABILITY_PERMISSION_REQUIRED', 'Capability request requires at least one permission.'));
  if (hasDuplicates(request.requestedPermissions)) errors.push(createCapabilityError('CAPABILITY_PERMISSION_DUPLICATE', 'Requested permissions must be unique.'));
  for (const permission of request.requestedPermissions) if (!isCapabilityPermission(permission)) errors.push(createCapabilityError('CAPABILITY_PERMISSION_INVALID', 'Requested permission is invalid.'));
  if (!isCapabilityScope(request.scope)) errors.push(createCapabilityError('CAPABILITY_SCOPE_INVALID', 'Requested scope is invalid.'));
  if (request.resourceRefs.some((ref) => ref.trim().length === 0)) errors.push(createCapabilityError('CAPABILITY_RESOURCE_REF_INVALID', 'Resource references must be non-empty.'));
  if (!isCapabilityMetadata(request.metadata)) errors.push(createCapabilityError('CAPABILITY_METADATA_INVALID', 'Request metadata is invalid.'));
  const serialization = validateCapabilitySerialization(request);
  return validationResult([...errors, ...serialization.errors]);
};

export const validateCapabilityToolResultEnvelope = (envelope: CapabilityToolResultEnvelope): CapabilityValidationResult => {
  const errors: CapabilityError[] = [];
  if (envelope.schemaVersion !== CAPABILITY_SCHEMA_VERSION) errors.push(createCapabilityError('CAPABILITY_TOOL_RESULT_SCHEMA_INVALID', 'Tool result schemaVersion is invalid.'));
  requiredString(envelope.resultId, 'resultId', errors);
  requiredString(envelope.requestId, 'requestId', errors);
  requiredString(envelope.capabilityId, 'capabilityId', errors);
  requiredString(envelope.adapterId, 'adapterId', errors);
  requiredString(envelope.safeSummary, 'safeSummary', errors);
  if (!isCapabilityToolResultStatus(envelope.status)) errors.push(createCapabilityError('CAPABILITY_TOOL_RESULT_STATUS_INVALID', 'Tool result status is invalid.'));
  if (envelope.outputTrust !== 'untrusted') errors.push(createCapabilityError('CAPABILITY_TOOL_RESULT_TRUST_INVALID', 'Tool result output must remain untrusted.'));
  if (!isCapabilityMetadata(envelope.metadata)) errors.push(createCapabilityError('CAPABILITY_METADATA_INVALID', 'Tool result metadata is invalid.'));
  const serialization = validateCapabilitySerialization(envelope);
  return validationResult([...errors, ...serialization.errors]);
};
