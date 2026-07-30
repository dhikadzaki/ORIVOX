import type { GovernanceError } from './governance-error.js';
import type { GovernancePolicyResolutionMetadata } from './governance-metadata.js';
import type { GovernanceThresholds } from './governance-thresholds.js';
import type { GovernanceWarning } from './governance-warning.js';

export type GovernanceRuleRef = Readonly<{
  id: string;
  code: string;
}>;

export type ResolvedGovernancePolicy = Readonly<{
  policyId: string;
  policyVersion: string;
  profileId: string;
  appliedRules: readonly GovernanceRuleRef[];
  requiredGateIds: readonly string[];
  optionalGateIds: readonly string[];
  disabledGateIds: readonly string[];
  thresholds: GovernanceThresholds;
  resolutionWarnings: readonly GovernanceWarning[];
  resolutionErrors: readonly GovernanceError[];
  metadata: GovernancePolicyResolutionMetadata;
}>;
