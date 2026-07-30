import type { GovernanceCategory } from './governance-category.js';
import type { GovernanceEvidence } from './governance-evidence.js';
import type { GovernanceSeverity } from './governance-severity.js';

export type QualityGateStatus =
  | 'pass'
  | 'warn'
  | 'fail'
  | 'blocked'
  | 'skipped'
  | 'not_applicable';

export type QualityGateResult = Readonly<{
  gateId: string;
  name: string;
  category: GovernanceCategory;
  status: QualityGateStatus;
  required: boolean;
  severity: GovernanceSeverity;
  evidence: readonly GovernanceEvidence[];
  findings: readonly string[];
  message: string;
}>;
