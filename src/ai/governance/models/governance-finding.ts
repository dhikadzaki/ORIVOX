import type { GovernanceCategory } from './governance-category.js';
import type { GovernanceEvidence } from './governance-evidence.js';
import type { GovernanceFindingMetadata } from './governance-metadata.js';
import type { GovernanceSeverity } from './governance-severity.js';

export type GovernanceFinding = Readonly<{
  id: string;
  code: string;
  category: GovernanceCategory;
  severity: GovernanceSeverity;
  title: string;
  description: string;
  evidence: readonly GovernanceEvidence[];
  recommendation?: string;
  affectsDecision: boolean;
  relatedGateIds: readonly string[];
  relatedDiagnosticIds: readonly string[];
  metadata: GovernanceFindingMetadata;
}>;
