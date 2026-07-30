import type { GovernancePolicyMetadata } from './governance-metadata.js';
import type { GovernanceProfile } from './governance-profile.js';
import type { GovernanceThresholds } from './governance-thresholds.js';

export type GovernancePolicyStatus =
  | 'draft'
  | 'active'
  | 'deprecated'
  | 'disabled';

export type GovernancePolicyTarget = Readonly<{
  executionType?: string;
  architectureMode?: string;
  providerFamily?: string;
  environmentProfile?: string;
}>;

export type GovernanceRequiredInput =
  | 'timeline'
  | 'metrics'
  | 'diagnostics'
  | 'execution_report'
  | 'policy';

export type GovernancePolicyRef = Readonly<{
  id: string;
  version: string;
}>;

export type GovernanceQualityGateDefinition = Readonly<{
  gateId: string;
  required: boolean;
  enabled: boolean;
}>;

export type GovernanceRiskRule = Readonly<{
  ruleId: string;
  enabled: boolean;
}>;

export type GovernanceComplianceRule = Readonly<{
  ruleId: string;
  required: boolean;
  enabled: boolean;
}>;

export type GovernanceApprovalRule = Readonly<{
  ruleId: string;
  enabled: boolean;
}>;

export type GovernancePolicy = Readonly<{
  id: string;
  name: string;
  version: string;
  status: GovernancePolicyStatus;
  description?: string;
  profile: GovernanceProfile;
  appliesTo: readonly GovernancePolicyTarget[];
  requiredInputs: readonly GovernanceRequiredInput[];
  qualityGates: readonly GovernanceQualityGateDefinition[];
  thresholds: GovernanceThresholds;
  riskRules: readonly GovernanceRiskRule[];
  complianceRules: readonly GovernanceComplianceRule[];
  approvalRules: readonly GovernanceApprovalRule[];
  metadata: GovernancePolicyMetadata;
}>;
