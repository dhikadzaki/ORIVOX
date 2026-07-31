import {
  CAPABILITY_SCHEMA_VERSION,
  createCapabilityError,
  createCapabilityMetadata,
  deterministicCapabilityAuditEventId,
  type CapabilityAuthorization,
  type CapabilityContract,
  type CapabilityDecision,
  type CapabilityError,
  type CapabilityGrant,
  type CapabilityLimits,
  type CapabilityPermission,
  type CapabilityPolicy,
  type CapabilityRequest,
  type CapabilityRiskLevel,
  type CapabilityValidationResult,
} from './models.js';
import { capabilityRiskExceeds, DEFAULT_CAPABILITY_POLICY, mergeCapabilityLimits } from './policy.js';
import { createInMemoryCapabilityContractRegistry, type CapabilityContractRegistry } from './registry.js';
import { validateCapabilityContract, validateCapabilityPolicy, validateCapabilityRequest, validateCapabilityToolResultEnvelope } from './validation.js';
import type { CapabilityToolResultEnvelope } from './models.js';

export type CapabilityPermissionEngine = Readonly<{
  authorize(request: CapabilityRequest): CapabilityAuthorization;
  validateToolResult(envelope: CapabilityToolResultEnvelope): CapabilityValidationResult;
  listContracts(): readonly CapabilityContract[];
}>;

export type CapabilityPermissionEngineOptions = Readonly<{
  registry?: CapabilityContractRegistry;
  policy?: CapabilityPolicy;
}>;

const uniquePermissions = (values: readonly CapabilityPermission[]): readonly CapabilityPermission[] =>
  Object.freeze([...new Set(values)].sort((left, right) => left.localeCompare(right)));

const includesAll = (available: readonly CapabilityPermission[], requested: readonly CapabilityPermission[]): readonly CapabilityPermission[] =>
  Object.freeze(requested.filter((permission) => !available.includes(permission)).sort((left, right) => left.localeCompare(right)));

const riskFor = (contract: CapabilityContract | undefined): CapabilityRiskLevel => contract?.riskLevel ?? 'critical';

const authorization = (details: Readonly<{
  request: CapabilityRequest;
  decision: CapabilityDecision;
  riskLevel: CapabilityRiskLevel;
  limits?: CapabilityLimits;
  reasons: readonly string[];
  grantedPermissions?: readonly CapabilityPermission[];
  deniedPermissions?: readonly CapabilityPermission[];
  warnings?: CapabilityAuthorization['warnings'];
  errors?: readonly CapabilityError[];
  metadata?: CapabilityAuthorization['metadata'];
}>): CapabilityAuthorization => {
  const deniedPermissions = uniquePermissions(details.deniedPermissions ?? Object.freeze([]));
  const grantedPermissions = uniquePermissions(details.grantedPermissions ?? Object.freeze([]));
  const decision = details.decision;
  const auditEvent = Object.freeze({
    eventId: deterministicCapabilityAuditEventId(details.request.requestId, 1),
    requestId: details.request.requestId,
    capabilityId: details.request.capabilityId,
    subjectId: details.request.subjectId,
    decision,
    riskLevel: details.riskLevel,
    timestamp: details.request.requestedAt,
    safeSummary: `Capability request ${decision}.`,
    metadata: createCapabilityMetadata({ reasonCount: details.reasons.length, deniedPermissionCount: deniedPermissions.length }),
  });
  return Object.freeze({
    requestId: details.request.requestId,
    capabilityId: details.request.capabilityId,
    decision,
    allowed: decision === 'allow',
    requiresReview: decision === 'review_required',
    riskLevel: details.riskLevel,
    grantedPermissions,
    deniedPermissions,
    limits: Object.freeze({ ...(details.limits ?? {}) }),
    reasons: Object.freeze([...details.reasons]),
    auditEvent,
    warnings: Object.freeze([...(details.warnings ?? [])]),
    errors: Object.freeze([...(details.errors ?? [])]),
    metadata: createCapabilityMetadata(details.metadata),
  });
};

const deny = (request: CapabilityRequest, reason: string, riskLevel: CapabilityRiskLevel, deniedPermissions: readonly CapabilityPermission[], errors: readonly CapabilityError[] = Object.freeze([])): CapabilityAuthorization =>
  authorization({ request, decision: 'deny', riskLevel, reasons: Object.freeze([reason]), deniedPermissions, errors });

const matchingGrant = (policy: CapabilityPolicy, capabilityId: string): CapabilityGrant | undefined =>
  policy.grants.find((grant) => grant.capabilityId === capabilityId);

export const authorizeCapabilityRequest = (
  request: CapabilityRequest,
  registry: CapabilityContractRegistry = createInMemoryCapabilityContractRegistry(),
  policy: CapabilityPolicy = DEFAULT_CAPABILITY_POLICY,
): CapabilityAuthorization => {
  const requestValidation = validateCapabilityRequest(request);
  if (!requestValidation.valid) return deny(request, 'CAPABILITY_REQUEST_INVALID', 'critical', request.requestedPermissions, requestValidation.errors);
  const policyValidation = validateCapabilityPolicy(policy);
  if (!policyValidation.valid) return deny(request, 'CAPABILITY_POLICY_INVALID', 'critical', request.requestedPermissions, policyValidation.errors);

  const contract = registry.get(request.capabilityId);
  if (contract === undefined) return deny(request, 'CAPABILITY_UNKNOWN', 'critical', request.requestedPermissions, Object.freeze([createCapabilityError('CAPABILITY_UNKNOWN', 'Capability contract was not found.')])) ;
  const contractValidation = validateCapabilityContract(contract);
  if (!contractValidation.valid) return deny(request, 'CAPABILITY_CONTRACT_INVALID', 'critical', request.requestedPermissions, contractValidation.errors);

  const requestedPermissions = uniquePermissions(request.requestedPermissions);
  const forbiddenPermissions = requestedPermissions.filter((permission) => policy.forbiddenPermissions.includes(permission));
  if (forbiddenPermissions.length > 0) return deny(request, 'CAPABILITY_PERMISSION_FORBIDDEN', riskFor(contract), forbiddenPermissions, Object.freeze([createCapabilityError('CAPABILITY_PERMISSION_FORBIDDEN', 'Requested permission is forbidden by policy.')])) ;

  const undeclaredPermissions = includesAll(contract.permissions, requestedPermissions);
  if (undeclaredPermissions.length > 0) return deny(request, 'CAPABILITY_PERMISSION_NOT_DECLARED', riskFor(contract), undeclaredPermissions, Object.freeze([createCapabilityError('CAPABILITY_PERMISSION_NOT_DECLARED', 'Requested permission is not declared by the capability contract.')])) ;

  const grant = matchingGrant(policy, contract.capabilityId);
  if (grant === undefined) return deny(request, 'CAPABILITY_NOT_GRANTED', riskFor(contract), requestedPermissions, Object.freeze([createCapabilityError('CAPABILITY_NOT_GRANTED', 'Capability is denied by default because no grant matched.')])) ;

  if (!contract.allowedScopes.includes(request.scope) || !grant.scopes.includes(request.scope)) return deny(request, 'CAPABILITY_SCOPE_NOT_ALLOWED', riskFor(contract), requestedPermissions, Object.freeze([createCapabilityError('CAPABILITY_SCOPE_NOT_ALLOWED', 'Requested capability scope is not allowed.')])) ;

  const ungrantedPermissions = includesAll(grant.permissions, requestedPermissions);
  if (ungrantedPermissions.length > 0) return deny(request, 'CAPABILITY_PERMISSION_NOT_GRANTED', riskFor(contract), ungrantedPermissions, Object.freeze([createCapabilityError('CAPABILITY_PERMISSION_NOT_GRANTED', 'Requested permission is not granted by policy.')])) ;

  if (capabilityRiskExceeds(contract.riskLevel, policy.maximumAllowedRisk) || capabilityRiskExceeds(contract.riskLevel, grant.maxRiskLevel)) {
    return deny(request, 'CAPABILITY_RISK_TOO_HIGH', contract.riskLevel, requestedPermissions, Object.freeze([createCapabilityError('CAPABILITY_RISK_TOO_HIGH', 'Capability risk exceeds policy limits.')])) ;
  }

  const limits = mergeCapabilityLimits(contract.limits, grant.limits);
  if (contract.requiresApproval || grant.requiresApproval || capabilityRiskExceeds(contract.riskLevel, policy.maximumAutomaticRisk)) {
    return authorization({ request, decision: 'review_required', riskLevel: contract.riskLevel, limits, reasons: Object.freeze(['CAPABILITY_REVIEW_REQUIRED']), grantedPermissions: requestedPermissions });
  }

  return authorization({ request, decision: 'allow', riskLevel: contract.riskLevel, limits, reasons: Object.freeze(['CAPABILITY_ALLOWED']), grantedPermissions: requestedPermissions });
};

export const createCapabilityPermissionEngine = (options: CapabilityPermissionEngineOptions = Object.freeze({})): CapabilityPermissionEngine => {
  const registry = options.registry ?? createInMemoryCapabilityContractRegistry();
  const policy = options.policy ?? DEFAULT_CAPABILITY_POLICY;
  return Object.freeze({
    authorize: (request): CapabilityAuthorization => authorizeCapabilityRequest(request, registry, policy),
    validateToolResult: validateCapabilityToolResultEnvelope,
    listContracts: (): readonly CapabilityContract[] => registry.list(),
  });
};

export const createCapabilityRequest = (details: Omit<CapabilityRequest, 'schemaVersion' | 'metadata'> & { metadata?: CapabilityRequest['metadata'] }): CapabilityRequest => Object.freeze({
  schemaVersion: CAPABILITY_SCHEMA_VERSION,
  ...details,
  requestedPermissions: Object.freeze([...details.requestedPermissions]),
  resourceRefs: Object.freeze([...details.resourceRefs]),
  metadata: createCapabilityMetadata(details.metadata),
});
