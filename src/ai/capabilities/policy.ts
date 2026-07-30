import {
  CAPABILITY_SCHEMA_VERSION,
  createCapabilityMetadata,
  type CapabilityGrant,
  type CapabilityLimits,
  type CapabilityPermission,
  type CapabilityPolicy,
  type CapabilityRiskLevel,
} from './models.js';

const riskOrder: Readonly<Record<CapabilityRiskLevel, number>> = Object.freeze({
  none: 0,
  low: 1,
  medium: 2,
  high: 3,
  critical: 4,
});

export const capabilityRiskOrderOf = (risk: CapabilityRiskLevel): number => riskOrder[risk];

export const capabilityRiskExceeds = (risk: CapabilityRiskLevel, maximum: CapabilityRiskLevel): boolean =>
  capabilityRiskOrderOf(risk) > capabilityRiskOrderOf(maximum);

const grant = (details: Omit<CapabilityGrant, 'metadata'> & { metadata?: CapabilityGrant['metadata'] }): CapabilityGrant => Object.freeze({
  ...details,
  permissions: Object.freeze([...details.permissions]),
  scopes: Object.freeze([...details.scopes]),
  limits: Object.freeze({ ...details.limits }),
  metadata: createCapabilityMetadata(details.metadata),
});

export const DEFAULT_CAPABILITY_POLICY: CapabilityPolicy = Object.freeze({
  schemaVersion: CAPABILITY_SCHEMA_VERSION,
  policyId: 'capability.policy.default',
  defaultDecision: 'deny',
  maximumAutomaticRisk: 'low',
  maximumAllowedRisk: 'medium',
  forbiddenPermissions: Object.freeze([
    'provider.call',
    'shell.execute',
    'network.call.scoped',
    'filesystem.write.scoped',
    'permission.modify',
    'secret.read',
  ] as const satisfies readonly CapabilityPermission[]),
  grants: Object.freeze([
    grant({ grantId: 'capability.grant.knowledge.read.safe', capabilityId: 'capability.knowledge.read.safe', permissions: Object.freeze(['knowledge.read.safe']), scopes: Object.freeze(['project', 'workspace']), maxRiskLevel: 'low', requiresApproval: false, limits: Object.freeze({ maxInvocationsPerExecution: 100, maxOutputBytes: 64 * 1024 }) }),
    grant({ grantId: 'capability.grant.session.read.safe', capabilityId: 'capability.session.read.safe', permissions: Object.freeze(['session.read.safe']), scopes: Object.freeze(['session', 'project']), maxRiskLevel: 'low', requiresApproval: false, limits: Object.freeze({ maxInvocationsPerExecution: 50, maxOutputBytes: 32 * 1024 }) }),
    grant({ grantId: 'capability.grant.report.read.safe', capabilityId: 'capability.report.read.safe', permissions: Object.freeze(['report.read.safe']), scopes: Object.freeze(['project', 'workspace']), maxRiskLevel: 'low', requiresApproval: false, limits: Object.freeze({ maxInvocationsPerExecution: 50, maxOutputBytes: 64 * 1024 }) }),
  ]),
  metadata: createCapabilityMetadata({ builtIn: true }),
});

const minimum = (left: number | undefined, right: number | undefined): number | undefined => {
  if (left === undefined) return right;
  if (right === undefined) return left;
  return Math.min(left, right);
};

export const mergeCapabilityLimits = (left: CapabilityLimits, right: CapabilityLimits = Object.freeze({})): CapabilityLimits => Object.freeze({
  ...(minimum(left.maxInvocationsPerExecution, right.maxInvocationsPerExecution) === undefined ? {} : { maxInvocationsPerExecution: minimum(left.maxInvocationsPerExecution, right.maxInvocationsPerExecution) }),
  ...(minimum(left.maxInputBytes, right.maxInputBytes) === undefined ? {} : { maxInputBytes: minimum(left.maxInputBytes, right.maxInputBytes) }),
  ...(minimum(left.maxOutputBytes, right.maxOutputBytes) === undefined ? {} : { maxOutputBytes: minimum(left.maxOutputBytes, right.maxOutputBytes) }),
  ...(minimum(left.timeoutMs, right.timeoutMs) === undefined ? {} : { timeoutMs: minimum(left.timeoutMs, right.timeoutMs) }),
});

export const createCapabilityPolicy = (overrides: Partial<CapabilityPolicy> = Object.freeze({})): CapabilityPolicy => Object.freeze({
  ...DEFAULT_CAPABILITY_POLICY,
  ...overrides,
  forbiddenPermissions: Object.freeze([...(overrides.forbiddenPermissions ?? DEFAULT_CAPABILITY_POLICY.forbiddenPermissions)]),
  grants: Object.freeze([...(overrides.grants ?? DEFAULT_CAPABILITY_POLICY.grants)]),
  metadata: createCapabilityMetadata(overrides.metadata ?? DEFAULT_CAPABILITY_POLICY.metadata),
});
