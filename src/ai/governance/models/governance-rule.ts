import type { DiagnosticsSnapshot } from '../../observability/diagnostics/index.js';
import type { MetricsSnapshot } from '../../observability/metrics/index.js';
import type { ExecutionReport } from '../../observability/reports/index.js';
import type { TimelineSnapshot } from '../../observability/timeline/index.js';
import type { GovernanceCategory } from './governance-category.js';
import type { GovernanceError } from './governance-error.js';
import type { GovernanceEvidence } from './governance-evidence.js';
import type { GovernanceFinding } from './governance-finding.js';
import type { GovernanceEvaluationMetadata, GovernanceRuleMetadata } from './governance-metadata.js';
import type { GovernanceRequiredInput } from './governance-policy.js';
import type { GovernanceSeverity } from './governance-severity.js';
import type { GovernanceThresholds } from './governance-thresholds.js';
import type { GovernanceWarning } from './governance-warning.js';
import type { QualityGateStatus } from './quality-gate-result.js';
import type { ResolvedGovernancePolicy } from './resolved-governance-policy.js';

export type GovernanceEvaluationContext = Readonly<{
  timeline?: TimelineSnapshot;
  metrics?: MetricsSnapshot;
  diagnostics?: DiagnosticsSnapshot;
  report?: ExecutionReport;
  policy: ResolvedGovernancePolicy;
  thresholds: GovernanceThresholds;
  metadata: GovernanceEvaluationMetadata;
}>;

export type GovernanceRuleResult = Readonly<{
  ruleId: string;
  gateId: string;
  status: QualityGateStatus;
  findings: readonly GovernanceFinding[];
  evidence: readonly GovernanceEvidence[];
  warnings: readonly GovernanceWarning[];
  errors: readonly GovernanceError[];
  message: string;
}>;

export type GovernanceRuleEvaluator = (
  context: GovernanceEvaluationContext
) => GovernanceRuleResult;

export type GovernanceRule = Readonly<{
  id: string;
  code: string;
  category: GovernanceCategory;
  severity: GovernanceSeverity;
  title: string;
  description: string;
  required: boolean;
  enabled: boolean;
  inputRequirements: readonly GovernanceRequiredInput[];
  evaluate: GovernanceRuleEvaluator;
  metadata: GovernanceRuleMetadata;
}>;
