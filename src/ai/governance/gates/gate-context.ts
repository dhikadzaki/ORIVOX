import type { DiagnosticsSnapshot } from '../../observability/diagnostics/index.js';
import type { MetricsSnapshot } from '../../observability/metrics/index.js';
import type { ExecutionReport } from '../../observability/reports/index.js';
import type { TimelineSnapshot } from '../../observability/timeline/index.js';
import type { GovernancePolicy, QualityGateResult, ResolvedGovernancePolicy } from '../models/index.js';

export type QualityGateContext = Readonly<{
  timeline?: TimelineSnapshot;
  metrics?: MetricsSnapshot;
  diagnostics?: DiagnosticsSnapshot;
  report?: ExecutionReport;
  policy: ResolvedGovernancePolicy;
  sourcePolicy?: GovernancePolicy;
  priorResults?: readonly QualityGateResult[];
}>;

export type QualityGateEvaluator = (context: QualityGateContext) => QualityGateResult;

export const isRequiredGate = (context: QualityGateContext, gateId: string): boolean =>
  context.policy.requiredGateIds.includes(gateId);

export const isOptionalGate = (context: QualityGateContext, gateId: string): boolean =>
  context.policy.optionalGateIds.includes(gateId);
