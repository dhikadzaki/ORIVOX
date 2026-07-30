import type { GovernanceCategory } from './governance-category.js';
import type { GovernanceEvidence } from './governance-evidence.js';
import type { GovernanceSeverity } from './governance-severity.js';

export type GovernanceError = Readonly<{
  code: string;
  category: GovernanceCategory;
  severity: GovernanceSeverity;
  message: string;
  recoverable: boolean;
  evidence: readonly GovernanceEvidence[];
}>;
