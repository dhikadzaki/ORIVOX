import {
  HUMAN_APPROVAL_SCHEMA_VERSION,
  createHumanApprovalMetadata,
  type HumanApprovalActionType,
  type HumanApprovalPolicy,
  type HumanApprovalRiskLevel,
} from './human-approval-models.js';

export const HUMAN_APPROVAL_RISK_ORDER: Readonly<Record<HumanApprovalRiskLevel, number>> = Object.freeze({
  low: 0,
  medium: 1,
  high: 2,
  critical: 3,
});

export const DEFAULT_HUMAN_APPROVAL_POLICY: HumanApprovalPolicy = Object.freeze({
  schemaVersion: HUMAN_APPROVAL_SCHEMA_VERSION,
  policyId: 'human.approval.policy.default',
  approvalRequiredActionTypes: Object.freeze(['filesystem.write', 'filesystem.delete', 'shell.execute', 'network.call', 'extension.invoke', 'workflow.commit', 'memory.delete'] as const satisfies readonly HumanApprovalActionType[]),
  maximumAutomaticRisk: 'medium',
  approvalExpiresInMs: 30 * 60 * 1000,
  metadata: createHumanApprovalMetadata({ builtIn: true }),
});

export const humanApprovalRiskAtMost = (value: HumanApprovalRiskLevel, maximum: HumanApprovalRiskLevel): boolean =>
  HUMAN_APPROVAL_RISK_ORDER[value] <= HUMAN_APPROVAL_RISK_ORDER[maximum];

export const createHumanApprovalPolicy = (overrides: Partial<HumanApprovalPolicy> = Object.freeze({})): HumanApprovalPolicy => Object.freeze({
  ...DEFAULT_HUMAN_APPROVAL_POLICY,
  ...overrides,
  approvalRequiredActionTypes: Object.freeze([...(overrides.approvalRequiredActionTypes ?? DEFAULT_HUMAN_APPROVAL_POLICY.approvalRequiredActionTypes)]),
  metadata: createHumanApprovalMetadata(overrides.metadata ?? DEFAULT_HUMAN_APPROVAL_POLICY.metadata),
});
