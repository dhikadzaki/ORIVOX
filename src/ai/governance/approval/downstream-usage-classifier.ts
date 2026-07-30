import type { DownstreamUsageReadiness, GovernanceDecision, GovernanceEvidence } from '../models/index.js';

export const classifyDownstreamUsage = (
  decision: GovernanceDecision,
  reason: string,
  evidence: readonly GovernanceEvidence[],
): DownstreamUsageReadiness => {
  if (decision === 'allow') {
    return Object.freeze({ allowed: true, usageLevel: 'full', reason, evidence: Object.freeze([...evidence]) });
  }
  if (decision === 'allow_with_warnings') {
    return Object.freeze({ allowed: true, usageLevel: 'restricted', reason, evidence: Object.freeze([...evidence]) });
  }
  if (decision === 'send_to_review') {
    return Object.freeze({ allowed: false, usageLevel: 'review_only', reason, evidence: Object.freeze([...evidence]) });
  }
  if (decision === 'reject' || decision === 'block') {
    return Object.freeze({ allowed: false, usageLevel: 'not_allowed', reason, evidence: Object.freeze([...evidence]) });
  }
  return Object.freeze({ allowed: false, usageLevel: 'unknown', reason, evidence: Object.freeze([...evidence]) });
};
