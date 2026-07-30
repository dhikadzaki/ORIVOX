import type { GovernanceCategory } from './governance-category.js';
import type { GovernanceEvidence } from './governance-evidence.js';
import type { GovernanceSeverity } from './governance-severity.js';

export type GovernanceWarning = Readonly<{
  code: string;
  category: GovernanceCategory;
  severity: Exclude<GovernanceSeverity, 'critical'>;
  message: string;
  evidence: readonly GovernanceEvidence[];
}>;
