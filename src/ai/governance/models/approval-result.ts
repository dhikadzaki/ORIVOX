import type { GovernanceDecision } from './governance-decision.js';
import type { GovernanceEvidence } from './governance-evidence.js';
import type { ApprovalResultMetadata } from './governance-metadata.js';

export type ApprovalStatus =
  | 'approved'
  | 'approved_with_warnings'
  | 'rejected'
  | 'blocked'
  | 'review_required'
  | 'not_evaluated';

export type ApprovalResult = Readonly<{
  status: ApprovalStatus;
  decision: GovernanceDecision;
  approved: boolean;
  requiresReview: boolean;
  reason: string;
  evidence: readonly GovernanceEvidence[];
  relatedGateIds: readonly string[];
  relatedFindingIds: readonly string[];
  relatedRiskIds: readonly string[];
  relatedComplianceFindingIds: readonly string[];
  metadata: ApprovalResultMetadata;
}>;
