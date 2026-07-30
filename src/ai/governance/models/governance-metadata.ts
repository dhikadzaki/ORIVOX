export type GovernanceMetadataValue = string | number | boolean;

export type GovernanceMetadata = Readonly<Record<string, GovernanceMetadataValue>>;
export type GovernancePolicyMetadata = GovernanceMetadata;
export type GovernanceRuleMetadata = GovernanceMetadata;
export type GovernanceFindingMetadata = GovernanceMetadata;
export type RiskAssessmentMetadata = GovernanceMetadata;
export type ComplianceFindingMetadata = GovernanceMetadata;
export type ApprovalResultMetadata = GovernanceMetadata;
export type GovernancePolicyRegistryMetadata = GovernanceMetadata;
export type GovernancePolicyResolutionMetadata = GovernanceMetadata;
export type GovernanceServiceInputMetadata = GovernanceMetadata;
export type GovernanceEvaluationMetadata = GovernanceMetadata;
