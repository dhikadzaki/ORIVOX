import type { GovernancePolicy, GovernancePolicyRegistry } from '../models/index.js';
import { DEFAULT_GOVERNANCE_POLICY, DEFAULT_GOVERNANCE_POLICY_ID } from './default-governance-policy.js';
import { ENTERPRISE_GOVERNANCE_POLICY } from './enterprise-governance-policy.js';
import { STRICT_GOVERNANCE_POLICY } from './strict-governance-policy.js';

export const createGovernancePolicyRegistry = (
  policies: readonly GovernancePolicy[] = [DEFAULT_GOVERNANCE_POLICY, STRICT_GOVERNANCE_POLICY, ENTERPRISE_GOVERNANCE_POLICY],
  defaultPolicyId = DEFAULT_GOVERNANCE_POLICY_ID,
): GovernancePolicyRegistry => Object.freeze({
  schemaVersion: '1.0',
  policies: Object.freeze([...policies].sort((left, right) => left.id.localeCompare(right.id))),
  defaultPolicyId,
  disabledPolicyIds: Object.freeze([]),
  metadata: Object.freeze({ phase: '4.3K.2', policyCount: policies.length }),
});

export const DEFAULT_GOVERNANCE_POLICY_REGISTRY = createGovernancePolicyRegistry();
