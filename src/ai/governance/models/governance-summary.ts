import type { GovernanceSeverity } from './governance-severity.js';

export type GovernanceSummary = Readonly<{
  title: string;
  description: string;
  highestSeverity: GovernanceSeverity;
  totalGates: number;
  passedGates: number;
  warnedGates: number;
  failedGates: number;
  blockedGates: number;
  totalFindings: number;
  totalRisks: number;
  totalComplianceFindings: number;
  requiresReview: boolean;
}>;
