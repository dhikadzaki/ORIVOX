import type { ComplianceFinding, GovernanceDecision } from '../models/index.js';

export const decisionFromCompliance = (findings: readonly ComplianceFinding[]): GovernanceDecision => {
  const required = findings.filter((finding) => finding.required);
  const critical = findings.some((finding) => finding.status === 'non_compliant' && finding.affectsDecision && finding.metadata.critical === true);
  const unknownRequired = required.some((finding) => finding.status === 'unknown');
  const failedRequired = required.some((finding) => finding.status === 'non_compliant');
  const warningOnly = findings.some((finding) => finding.status === 'partially_compliant');
  // block is only a governance decision label; this helper never controls runtime execution.
  if (critical) return 'block';
  if (unknownRequired) return 'send_to_review';
  if (failedRequired) return 'reject';
  if (warningOnly) return 'allow_with_warnings';
  if (findings.length > 0 && findings.every((finding) => finding.status === 'compliant' || finding.status === 'not_applicable')) return 'allow';
  return 'no_decision';
};
