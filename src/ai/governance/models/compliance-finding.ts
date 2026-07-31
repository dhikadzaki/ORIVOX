import type { GovernanceEvidence } from './governance-evidence.js';
import type { ComplianceFindingMetadata } from './governance-metadata.js';

export type ComplianceStatus =
  | 'compliant'
  | 'non_compliant'
  | 'partially_compliant'
  | 'not_applicable'
  | 'unknown';

export type ComplianceFinding = Readonly<{
  id: string;
  ruleId: string;
  policyId: string;
  status: ComplianceStatus;
  title: string;
  description: string;
  evidence: readonly GovernanceEvidence[];
  required: boolean;
  affectsDecision: boolean;
  metadata: ComplianceFindingMetadata;
}>;
