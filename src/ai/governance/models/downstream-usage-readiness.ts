import type { GovernanceEvidence } from './governance-evidence.js';

export type DownstreamUsageLevel =
  | 'full'
  | 'restricted'
  | 'review_only'
  | 'not_allowed'
  | 'unknown';

export type DownstreamUsageReadiness = Readonly<{
  allowed: boolean;
  usageLevel: DownstreamUsageLevel;
  reason: string;
  evidence: readonly GovernanceEvidence[];
}>;
