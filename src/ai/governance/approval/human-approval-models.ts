export const HUMAN_APPROVAL_SCHEMA_VERSION = '1.0';

export type HumanApprovalActionType =
  | 'filesystem.write'
  | 'filesystem.delete'
  | 'shell.execute'
  | 'network.call'
  | 'provider.call'
  | 'extension.invoke'
  | 'workflow.commit'
  | 'memory.delete';

export type HumanApprovalRiskLevel = 'low' | 'medium' | 'high' | 'critical';
export type HumanApprovalStatus = 'proposed' | 'approved' | 'rejected' | 'expired' | 'revoked' | 'committed';
export type CommitBoundaryDecision = 'allowed' | 'blocked' | 'requires_approval';

export const HUMAN_APPROVAL_ACTION_TYPES = Object.freeze([
  'filesystem.write',
  'filesystem.delete',
  'shell.execute',
  'network.call',
  'provider.call',
  'extension.invoke',
  'workflow.commit',
  'memory.delete',
] as const satisfies readonly HumanApprovalActionType[]);

export const HUMAN_APPROVAL_RISK_LEVELS = Object.freeze([
  'low',
  'medium',
  'high',
  'critical',
] as const satisfies readonly HumanApprovalRiskLevel[]);

export const HUMAN_APPROVAL_STATUSES = Object.freeze([
  'proposed',
  'approved',
  'rejected',
  'expired',
  'revoked',
  'committed',
] as const satisfies readonly HumanApprovalStatus[]);

export const isHumanApprovalActionType = (value: unknown): value is HumanApprovalActionType =>
  typeof value === 'string' && HUMAN_APPROVAL_ACTION_TYPES.includes(value as HumanApprovalActionType);

export const isHumanApprovalRiskLevel = (value: unknown): value is HumanApprovalRiskLevel =>
  typeof value === 'string' && HUMAN_APPROVAL_RISK_LEVELS.includes(value as HumanApprovalRiskLevel);

export const isHumanApprovalStatus = (value: unknown): value is HumanApprovalStatus =>
  typeof value === 'string' && HUMAN_APPROVAL_STATUSES.includes(value as HumanApprovalStatus);

export type HumanApprovalMetadataValue = string | number | boolean | null;
export type HumanApprovalMetadata = Readonly<Record<string, HumanApprovalMetadataValue>>;

export const createHumanApprovalMetadata = (metadata: HumanApprovalMetadata = Object.freeze({})): HumanApprovalMetadata =>
  Object.freeze({ ...metadata });

export const isHumanApprovalMetadata = (value: unknown): value is HumanApprovalMetadata => {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  return Object.entries(value as Readonly<Record<string, unknown>>).every(([key, nested]) =>
    key.trim().length > 0 && (nested === null || typeof nested === 'string' || typeof nested === 'boolean' || (typeof nested === 'number' && Number.isFinite(nested)))
  );
};

export type HumanApprovalAction = Readonly<{
  actionId: string;
  actionType: HumanApprovalActionType;
  title: string;
  safeSummary: string;
  resourceRefs: readonly string[];
  preview: string;
  riskLevel: HumanApprovalRiskLevel;
  requestedBy: string;
  metadata: HumanApprovalMetadata;
}>;

export type HumanApprovalPolicy = Readonly<{
  schemaVersion: typeof HUMAN_APPROVAL_SCHEMA_VERSION;
  policyId: string;
  approvalRequiredActionTypes: readonly HumanApprovalActionType[];
  maximumAutomaticRisk: HumanApprovalRiskLevel;
  approvalExpiresInMs: number;
  metadata: HumanApprovalMetadata;
}>;

export type HumanApprovalRequest = Readonly<{
  requestId: string;
  action: HumanApprovalAction;
  timestamp: string;
  metadata: HumanApprovalMetadata;
}>;

export type HumanApprovalRecord = Readonly<{
  schemaVersion: typeof HUMAN_APPROVAL_SCHEMA_VERSION;
  approvalId: string;
  requestId: string;
  action: HumanApprovalAction;
  actionFingerprint: string;
  status: HumanApprovalStatus;
  requiresApproval: boolean;
  requestedAt: string;
  expiresAt: string;
  approvedBy?: string;
  approvedAt?: string;
  rejectedBy?: string;
  rejectedAt?: string;
  rejectionReason?: string;
  revokedBy?: string;
  revokedAt?: string;
  revokeReason?: string;
  committedAt?: string;
  metadata: HumanApprovalMetadata;
}>;

export type ApprovalWorkflowWaitState = Readonly<{
  executionId: string;
  status: 'waiting_for_approval';
  approvalId: string;
  actionId: string;
  actionFingerprint: string;
  reason: string;
  metadata: HumanApprovalMetadata;
}>;

export type HumanApprovalError = Readonly<{
  code: string;
  message: string;
  retryable: boolean;
  severity: 'error' | 'critical';
  metadata: HumanApprovalMetadata;
}>;

export type HumanApprovalWarning = Readonly<{
  code: string;
  message: string;
  severity: 'info' | 'warning';
  metadata: HumanApprovalMetadata;
}>;

export type HumanApprovalAuditEvent = Readonly<{
  eventId: string;
  approvalId: string;
  sequence: number;
  eventType: 'human.approval.proposed' | 'human.approval.approved' | 'human.approval.rejected' | 'human.approval.revoked' | 'human.approval.expired' | 'human.commit.allowed' | 'human.commit.blocked' | 'human.commit.committed';
  status: HumanApprovalStatus;
  timestamp: string;
  safeSummary: string;
  metadata: HumanApprovalMetadata;
}>;

export type CommitBoundaryEvaluation = Readonly<{
  decision: CommitBoundaryDecision;
  allowed: boolean;
  requiresApproval: boolean;
  reason: string;
  record?: HumanApprovalRecord;
  warnings: readonly HumanApprovalWarning[];
  errors: readonly HumanApprovalError[];
  auditEvent: HumanApprovalAuditEvent;
  metadata: HumanApprovalMetadata;
}>;

export type HumanApprovalResult<TValue = HumanApprovalRecord> = Readonly<{
  ok: boolean;
  value?: TValue;
  values: readonly TValue[];
  warnings: readonly HumanApprovalWarning[];
  errors: readonly HumanApprovalError[];
  auditEvents: readonly HumanApprovalAuditEvent[];
  metadata: HumanApprovalMetadata;
}>;

export const createHumanApprovalError = (
  code: string,
  message: string,
  metadata: HumanApprovalMetadata = Object.freeze({}),
  retryable = false,
): HumanApprovalError => Object.freeze({
  code,
  message,
  retryable,
  severity: 'error',
  metadata: createHumanApprovalMetadata(metadata),
});

export const createHumanApprovalWarning = (
  code: string,
  message: string,
  metadata: HumanApprovalMetadata = Object.freeze({}),
): HumanApprovalWarning => Object.freeze({
  code,
  message,
  severity: 'warning',
  metadata: createHumanApprovalMetadata(metadata),
});

const sanitizeSegment = (value: string): string => {
  const normalized = value.trim().toLowerCase().replace(/[^a-z0-9]+/gu, '.').replace(/^\.+|\.+$/gu, '');
  return normalized.length > 0 ? normalized : 'ref';
};

export const deterministicHumanApprovalId = (requestId: string): string =>
  `human.approval.${sanitizeSegment(requestId)}`;

export const deterministicHumanApprovalAuditEventId = (approvalId: string, sequence: number): string => {
  if (!Number.isInteger(sequence) || sequence < 0) throw new Error('sequence must be a non-negative integer');
  return `human.approval.audit.${sanitizeSegment(approvalId)}.${sequence.toString().padStart(6, '0')}`;
};
