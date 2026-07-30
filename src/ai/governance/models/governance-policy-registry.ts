import type { GovernancePolicyRegistryMetadata } from './governance-metadata.js';
import type { GovernancePolicy } from './governance-policy.js';

export type GovernancePolicyRegistry = Readonly<{
  schemaVersion: string;
  policies: readonly GovernancePolicy[];
  defaultPolicyId: string;
  disabledPolicyIds: readonly string[];
  metadata: GovernancePolicyRegistryMetadata;
}>;
