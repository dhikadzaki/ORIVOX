import { governanceGateOrderOf } from '../gates/gate-order.js';
import type { GovernanceError, GovernancePolicy, GovernancePolicyRegistry, GovernanceProfile, GovernanceRuleRef, GovernanceWarning, ResolvedGovernancePolicy } from '../models/index.js';
import { validateGovernancePolicyRegistry } from './governance-policy-validator.js';

export type ResolveGovernancePolicyInput = Readonly<{
  registry: GovernancePolicyRegistry;
  explicitPolicyId?: string;
  executionType?: string;
  architectureMode?: string;
  profile?: GovernanceProfile;
}>;

export type ResolveGovernancePolicyResult = Readonly<{
  policy?: ResolvedGovernancePolicy;
  sourcePolicy?: GovernancePolicy;
  warnings: readonly GovernanceWarning[];
  errors: readonly GovernanceError[];
}>;

const byGateOrder = (left: string, right: string): number => governanceGateOrderOf(left) - governanceGateOrderOf(right) || left.localeCompare(right);

const byPolicyId = (left: GovernancePolicy, right: GovernancePolicy): number => left.id.localeCompare(right.id);

const hasTargetMatch = (policy: GovernancePolicy, field: 'executionType' | 'architectureMode', value: string | undefined): boolean =>
  value !== undefined && policy.appliesTo.some((target) => target[field] === value);

const ruleRefsFromPolicy = (policy: GovernancePolicy): readonly GovernanceRuleRef[] => Object.freeze([
  ...policy.riskRules.filter((rule) => rule.enabled).map((rule) => Object.freeze({ id: rule.ruleId, code: rule.ruleId })),
  ...policy.complianceRules.filter((rule) => rule.enabled).map((rule) => Object.freeze({ id: rule.ruleId, code: rule.ruleId })),
  ...policy.approvalRules.filter((rule) => rule.enabled).map((rule) => Object.freeze({ id: rule.ruleId, code: rule.ruleId })),
].sort((left, right) => left.id.localeCompare(right.id) || left.code.localeCompare(right.code)));

const resolveCandidate = (input: ResolveGovernancePolicyInput, policies: readonly GovernancePolicy[]): GovernancePolicy | undefined => {
  if (input.explicitPolicyId !== undefined) return policies.find((policy) => policy.id === input.explicitPolicyId);
  const executionMatch = policies.filter((policy) => hasTargetMatch(policy, 'executionType', input.executionType));
  if (executionMatch.length > 0) return executionMatch[0];
  const architectureMatch = policies.filter((policy) => hasTargetMatch(policy, 'architectureMode', input.architectureMode));
  if (architectureMatch.length > 0) return architectureMatch[0];
  const profileMatch = policies.filter((policy) => input.profile !== undefined && policy.profile === input.profile);
  if (profileMatch.length > 0) return profileMatch[0];
  return policies.find((policy) => policy.id === input.registry.defaultPolicyId) ?? policies[0];
};

export const resolveGovernancePolicy = (input: ResolveGovernancePolicyInput): ResolveGovernancePolicyResult => {
  const registryValidation = validateGovernancePolicyRegistry(input.registry);
  const warnings: GovernanceWarning[] = [...registryValidation.warnings];
  const errors: GovernanceError[] = [...registryValidation.errors];
  const disabled = new Set(input.registry.disabledPolicyIds);
  const policies = Object.freeze(input.registry.policies
    .filter((policy) => policy.status === 'active' && !disabled.has(policy.id))
    .sort(byPolicyId));
  const sourcePolicy = resolveCandidate(input, policies);
  if (sourcePolicy === undefined) {
    errors.push(Object.freeze({
      code: 'GOVERNANCE_POLICY_NOT_RESOLVED',
      category: 'policy',
      severity: 'critical',
      message: 'No active governance policy could be resolved.',
      recoverable: true,
      evidence: Object.freeze([Object.freeze({ id: 'policy:resolution:not_resolved', source: 'policy', ref: 'resolution', label: 'not_resolved', safe: true })]),
    }));
    return Object.freeze({ warnings: Object.freeze(warnings), errors: Object.freeze(errors) });
  }
  const enabledGates = sourcePolicy.qualityGates.filter((gate) => gate.enabled);
  const disabledGateIds = sourcePolicy.qualityGates.filter((gate) => !gate.enabled).map((gate) => gate.gateId).sort(byGateOrder);
  const requiredGateIds = enabledGates.filter((gate) => gate.required).map((gate) => gate.gateId).sort(byGateOrder);
  const optionalGateIds = enabledGates.filter((gate) => !gate.required).map((gate) => gate.gateId).sort(byGateOrder);
  const policy: ResolvedGovernancePolicy = Object.freeze({
    policyId: sourcePolicy.id,
    policyVersion: sourcePolicy.version,
    profileId: sourcePolicy.profile,
    appliedRules: ruleRefsFromPolicy(sourcePolicy),
    requiredGateIds: Object.freeze(requiredGateIds),
    optionalGateIds: Object.freeze(optionalGateIds),
    disabledGateIds: Object.freeze(disabledGateIds),
    thresholds: sourcePolicy.thresholds,
    resolutionWarnings: Object.freeze(warnings),
    resolutionErrors: Object.freeze(errors),
    metadata: Object.freeze({ sourcePolicyCount: input.registry.policies.length, activePolicyCount: policies.length }),
  });
  return Object.freeze({ policy, sourcePolicy, warnings: Object.freeze(warnings), errors: Object.freeze(errors) });
};
