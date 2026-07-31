import { createHash } from 'node:crypto';

import {
  HUMAN_APPROVAL_SCHEMA_VERSION,
  createHumanApprovalError,
  createHumanApprovalMetadata,
  deterministicHumanApprovalAuditEventId,
  deterministicHumanApprovalId,
  type ApprovalWorkflowWaitState,
  type CommitBoundaryEvaluation,
  type HumanApprovalAction,
  type HumanApprovalAuditEvent,
  type HumanApprovalError,
  type HumanApprovalPolicy,
  type HumanApprovalRecord,
  type HumanApprovalRequest,
  type HumanApprovalResult,
  type HumanApprovalStatus,
} from './human-approval-models.js';
import { DEFAULT_HUMAN_APPROVAL_POLICY, humanApprovalRiskAtMost } from './human-approval-policy.js';
import { validateHumanApprovalPolicy, validateHumanApprovalRecord, validateHumanApprovalRequest } from './human-approval-validation.js';

export type HumanApprovalService = Readonly<{
  proposeAction(request: HumanApprovalRequest): HumanApprovalResult;
  approveAction(approvalId: string, timestamp: string, approverId: string, currentAction: HumanApprovalAction): HumanApprovalResult;
  rejectAction(approvalId: string, timestamp: string, reviewerId: string, reason: string): HumanApprovalResult;
  revokeApproval(approvalId: string, timestamp: string, reviewerId: string, reason: string): HumanApprovalResult;
  evaluateCommit(approvalId: string, timestamp: string, currentAction: HumanApprovalAction): CommitBoundaryEvaluation;
  commitApprovedAction(approvalId: string, timestamp: string, currentAction: HumanApprovalAction): HumanApprovalResult;
  getById(approvalId: string): HumanApprovalRecord | undefined;
  getAll(): readonly HumanApprovalRecord[];
  listAuditEvents(approvalId?: string): readonly HumanApprovalAuditEvent[];
  clear(): HumanApprovalResult;
}>;

const stableValue = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(stableValue);
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value as Readonly<Record<string, unknown>>)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, nested]) => [key, stableValue(nested)]));
  }
  return value;
};

const stableJson = (value: unknown): string => JSON.stringify(stableValue(value));

const cloneRecord = (record: HumanApprovalRecord): HumanApprovalRecord => structuredClone(record) as HumanApprovalRecord;

const isNonEmptyString = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;

const isExpiredAt = (record: HumanApprovalRecord, timestamp: string): boolean => Date.parse(timestamp) >= Date.parse(record.expiresAt);

const result = <TValue>(details: Partial<HumanApprovalResult<TValue>> = Object.freeze({})): HumanApprovalResult<TValue> => Object.freeze({
  ok: details.ok ?? (details.errors === undefined || details.errors.length === 0),
  ...(details.value === undefined ? {} : { value: details.value }),
  values: Object.freeze([...(details.values ?? [])]),
  warnings: Object.freeze([...(details.warnings ?? [])]),
  errors: Object.freeze([...(details.errors ?? [])]),
  auditEvents: Object.freeze([...(details.auditEvents ?? [])]),
  metadata: createHumanApprovalMetadata(details.metadata),
});

const eventFor = (
  events: readonly HumanApprovalAuditEvent[],
  record: HumanApprovalRecord,
  eventType: HumanApprovalAuditEvent['eventType'],
  timestamp: string,
  safeSummary: string,
): HumanApprovalAuditEvent => {
  const sequence = events.filter((event) => event.approvalId === record.approvalId).length + 1;
  return Object.freeze({
    eventId: deterministicHumanApprovalAuditEventId(record.approvalId, sequence),
    approvalId: record.approvalId,
    sequence,
    eventType,
    status: record.status,
    timestamp,
    safeSummary,
    metadata: createHumanApprovalMetadata({ actionId: record.action.actionId, fingerprint: record.actionFingerprint }),
  });
};

export const fingerprintHumanApprovalAction = (action: HumanApprovalAction): string =>
  `sha256:${createHash('sha256').update(stableJson({
    actionId: action.actionId,
    actionType: action.actionType,
    resourceRefs: [...action.resourceRefs].sort((left, right) => left.localeCompare(right)),
    preview: action.preview,
    riskLevel: action.riskLevel,
    safeSummary: action.safeSummary,
    title: action.title,
  })).digest('hex')}`;

export const requiresHumanApproval = (action: HumanApprovalAction, policy: HumanApprovalPolicy = DEFAULT_HUMAN_APPROVAL_POLICY): boolean =>
  policy.approvalRequiredActionTypes.includes(action.actionType) || !humanApprovalRiskAtMost(action.riskLevel, policy.maximumAutomaticRisk);

export const createApprovalWorkflowWaitState = (record: HumanApprovalRecord, executionId: string): ApprovalWorkflowWaitState => Object.freeze({
  executionId,
  status: 'waiting_for_approval',
  approvalId: record.approvalId,
  actionId: record.action.actionId,
  actionFingerprint: record.actionFingerprint,
  reason: 'Execution is waiting for human approval before commit.',
  metadata: createHumanApprovalMetadata({ requestId: record.requestId, expiresAt: record.expiresAt }),
});

export const createHumanApprovalService = (policy: HumanApprovalPolicy = DEFAULT_HUMAN_APPROVAL_POLICY): HumanApprovalService => {
  let records = Object.freeze([] as HumanApprovalRecord[]);
  let auditEvents = Object.freeze([] as HumanApprovalAuditEvent[]);
  const appendEvent = (event: HumanApprovalAuditEvent): void => {
    auditEvents = Object.freeze([...auditEvents, event].sort((left, right) => left.approvalId.localeCompare(right.approvalId) || left.sequence - right.sequence));
  };
  const read = (approvalId: string): HumanApprovalRecord | undefined => records.find((record) => record.approvalId === approvalId);
  const replace = (record: HumanApprovalRecord): void => {
    records = Object.freeze([...records.filter((item) => item.approvalId !== record.approvalId), cloneRecord(record)].sort((left, right) => left.approvalId.localeCompare(right.approvalId)));
  };
  const failForRecord = (record: HumanApprovalRecord | undefined, errors: readonly HumanApprovalError[]): HumanApprovalResult =>
    result({ ok: false, ...(record === undefined ? {} : { value: cloneRecord(record), values: Object.freeze([cloneRecord(record)]) }), errors });
  const expireRecord = (record: HumanApprovalRecord, timestamp: string): HumanApprovalRecord => {
    const expired = Object.freeze({ ...record, status: 'expired' as const, metadata: createHumanApprovalMetadata({ ...record.metadata, expiredAt: timestamp }) });
    replace(expired);
    const event = eventFor(auditEvents, expired, 'human.approval.expired', timestamp, 'Approval expired.');
    appendEvent(event);
    return expired;
  };

  const service: HumanApprovalService = Object.freeze({
    proposeAction: (request): HumanApprovalResult => {
      const policyValidation = validateHumanApprovalPolicy(policy);
      if (!policyValidation.valid) return result({ ok: false, errors: policyValidation.errors });
      const requestValidation = validateHumanApprovalRequest(request);
      if (!requestValidation.valid) return result({ ok: false, errors: requestValidation.errors });
      const approvalId = deterministicHumanApprovalId(request.requestId);
      if (read(approvalId) !== undefined) return result({ ok: false, errors: Object.freeze([createHumanApprovalError('HUMAN_APPROVAL_DUPLICATE', 'Approval request already exists.')]) });
      const requiresApproval = requiresHumanApproval(request.action, policy);
      const expiresAt = new Date(Date.parse(request.timestamp) + policy.approvalExpiresInMs).toISOString();
      const record: HumanApprovalRecord = Object.freeze({
        schemaVersion: HUMAN_APPROVAL_SCHEMA_VERSION,
        approvalId,
        requestId: request.requestId,
        action: structuredClone(request.action) as HumanApprovalAction,
        actionFingerprint: fingerprintHumanApprovalAction(request.action),
        status: requiresApproval ? 'proposed' : 'approved',
        requiresApproval,
        requestedAt: request.timestamp,
        expiresAt,
        ...(requiresApproval ? {} : { approvedBy: 'policy:auto', approvedAt: request.timestamp }),
        metadata: createHumanApprovalMetadata({ ...request.metadata, policyId: policy.policyId }),
      });
      const recordValidation = validateHumanApprovalRecord(record);
      if (!recordValidation.valid) return result({ ok: false, errors: recordValidation.errors });
      records = Object.freeze([...records, cloneRecord(record)].sort((left, right) => left.approvalId.localeCompare(right.approvalId)));
      const proposedEvent = eventFor(auditEvents, record, 'human.approval.proposed', request.timestamp, 'Action proposed for commit boundary.');
      appendEvent(proposedEvent);
      if (!requiresApproval) {
        const approvedEvent = eventFor(auditEvents, record, 'human.approval.approved', request.timestamp, 'Action auto-approved by policy.');
        appendEvent(approvedEvent);
        return result({ value: cloneRecord(record), values: Object.freeze([cloneRecord(record)]), auditEvents: Object.freeze([proposedEvent, approvedEvent]) });
      }
      return result({ value: cloneRecord(record), values: Object.freeze([cloneRecord(record)]), auditEvents: Object.freeze([proposedEvent]) });
    },
    approveAction: (approvalId, timestamp, approverId, currentAction): HumanApprovalResult => {
      const current = read(approvalId);
      if (current === undefined) return failForRecord(undefined, Object.freeze([createHumanApprovalError('HUMAN_APPROVAL_NOT_FOUND', 'Approval record was not found.')]));
      if (!isNonEmptyString(approverId)) return failForRecord(current, Object.freeze([createHumanApprovalError('HUMAN_APPROVAL_APPROVER_REQUIRED', 'approverId is required.')]));
      if (current.status !== 'proposed') return failForRecord(current, Object.freeze([createHumanApprovalError('HUMAN_APPROVAL_INVALID_STATE', 'Only proposed approvals can be approved.')]));
      if (isExpiredAt(current, timestamp)) return failForRecord(expireRecord(current, timestamp), Object.freeze([createHumanApprovalError('HUMAN_APPROVAL_EXPIRED', 'Approval request has expired.')]));
      if (fingerprintHumanApprovalAction(currentAction) !== current.actionFingerprint) return failForRecord(current, Object.freeze([createHumanApprovalError('HUMAN_APPROVAL_FINGERPRINT_CHANGED', 'Action changed after approval request was created.')]));
      const approved = Object.freeze({ ...current, status: 'approved' as const, approvedBy: approverId, approvedAt: timestamp });
      const validation = validateHumanApprovalRecord(approved);
      if (!validation.valid) return result({ ok: false, errors: validation.errors });
      replace(approved);
      const event = eventFor(auditEvents, approved, 'human.approval.approved', timestamp, 'Action approved by human reviewer.');
      appendEvent(event);
      return result({ value: cloneRecord(approved), values: Object.freeze([cloneRecord(approved)]), auditEvents: Object.freeze([event]) });
    },
    rejectAction: (approvalId, timestamp, reviewerId, reason): HumanApprovalResult => {
      const current = read(approvalId);
      if (current === undefined) return failForRecord(undefined, Object.freeze([createHumanApprovalError('HUMAN_APPROVAL_NOT_FOUND', 'Approval record was not found.')]));
      if (!isNonEmptyString(reviewerId) || !isNonEmptyString(reason)) return failForRecord(current, Object.freeze([createHumanApprovalError('HUMAN_APPROVAL_REJECTION_INVALID', 'reviewerId and reason are required.')]));
      if (current.status !== 'proposed') return failForRecord(current, Object.freeze([createHumanApprovalError('HUMAN_APPROVAL_INVALID_STATE', 'Only proposed approvals can be rejected.')]));
      const rejected = Object.freeze({ ...current, status: 'rejected' as const, rejectedBy: reviewerId, rejectedAt: timestamp, rejectionReason: reason });
      const validation = validateHumanApprovalRecord(rejected);
      if (!validation.valid) return result({ ok: false, errors: validation.errors });
      replace(rejected);
      const event = eventFor(auditEvents, rejected, 'human.approval.rejected', timestamp, 'Action rejected by human reviewer.');
      appendEvent(event);
      return result({ value: cloneRecord(rejected), values: Object.freeze([cloneRecord(rejected)]), auditEvents: Object.freeze([event]) });
    },
    revokeApproval: (approvalId, timestamp, reviewerId, reason): HumanApprovalResult => {
      const current = read(approvalId);
      if (current === undefined) return failForRecord(undefined, Object.freeze([createHumanApprovalError('HUMAN_APPROVAL_NOT_FOUND', 'Approval record was not found.')]));
      if (!isNonEmptyString(reviewerId) || !isNonEmptyString(reason)) return failForRecord(current, Object.freeze([createHumanApprovalError('HUMAN_APPROVAL_REVOCATION_INVALID', 'reviewerId and reason are required.')]));
      if (current.status !== 'approved') return failForRecord(current, Object.freeze([createHumanApprovalError('HUMAN_APPROVAL_INVALID_STATE', 'Only approved records can be revoked.')]));
      const revoked = Object.freeze({ ...current, status: 'revoked' as const, revokedBy: reviewerId, revokedAt: timestamp, revokeReason: reason });
      const validation = validateHumanApprovalRecord(revoked);
      if (!validation.valid) return result({ ok: false, errors: validation.errors });
      replace(revoked);
      const event = eventFor(auditEvents, revoked, 'human.approval.revoked', timestamp, 'Approval revoked by human reviewer.');
      appendEvent(event);
      return result({ value: cloneRecord(revoked), values: Object.freeze([cloneRecord(revoked)]), auditEvents: Object.freeze([event]) });
    },
    evaluateCommit: (approvalId, timestamp, currentAction): CommitBoundaryEvaluation => {
      let current = read(approvalId);
      const errors: HumanApprovalError[] = [];
      let decision: CommitBoundaryEvaluation['decision'] = 'blocked';
      let reason = 'Commit is blocked.';
      if (current === undefined) {
        errors.push(createHumanApprovalError('HUMAN_APPROVAL_NOT_FOUND', 'Approval record was not found.'));
      } else if ((current.status === 'proposed' || current.status === 'approved') && isExpiredAt(current, timestamp)) {
        current = expireRecord(current, timestamp);
        errors.push(createHumanApprovalError('HUMAN_APPROVAL_EXPIRED', 'Approval has expired.'));
        reason = 'Approval expired before commit.';
      } else if (fingerprintHumanApprovalAction(currentAction) !== current.actionFingerprint) {
        errors.push(createHumanApprovalError('HUMAN_APPROVAL_FINGERPRINT_CHANGED', 'Action changed after approval.'));
        reason = 'Commit is blocked because the action fingerprint changed.';
      } else if (current.status === 'approved') {
        decision = 'allowed';
        reason = 'Commit is allowed by current approval.';
      } else if (current.status === 'proposed') {
        decision = 'requires_approval';
        reason = 'Commit requires human approval.';
      } else {
        errors.push(createHumanApprovalError('HUMAN_APPROVAL_INVALID_STATE', `Approval status ${current.status} cannot be committed.`));
      }
      const event = current === undefined
        ? Object.freeze({
            eventId: deterministicHumanApprovalAuditEventId(approvalId, 1),
            approvalId,
            sequence: 1,
            eventType: 'human.commit.blocked' as const,
            status: 'rejected' as HumanApprovalStatus,
            timestamp,
            safeSummary: reason,
            metadata: createHumanApprovalMetadata(),
          })
        : eventFor(auditEvents, current, decision === 'allowed' ? 'human.commit.allowed' : 'human.commit.blocked', timestamp, reason);
      appendEvent(event);
      return Object.freeze({
        decision,
        allowed: decision === 'allowed',
        requiresApproval: decision === 'requires_approval',
        reason,
        ...(current === undefined ? {} : { record: cloneRecord(current) }),
        warnings: Object.freeze([]),
        errors: Object.freeze(errors),
        auditEvent: event,
        metadata: createHumanApprovalMetadata(),
      });
    },
    commitApprovedAction: (approvalId, timestamp, currentAction): HumanApprovalResult => {
      const evaluation = service.evaluateCommit(approvalId, timestamp, currentAction);
      if (!evaluation.allowed || evaluation.record === undefined) return result({ ok: false, errors: evaluation.errors, auditEvents: Object.freeze([evaluation.auditEvent]) });
      const committed = Object.freeze({ ...evaluation.record, status: 'committed' as const, committedAt: timestamp });
      const validation = validateHumanApprovalRecord(committed);
      if (!validation.valid) return result({ ok: false, errors: validation.errors });
      replace(committed);
      const event = eventFor(auditEvents, committed, 'human.commit.committed', timestamp, 'Approved action committed.');
      appendEvent(event);
      return result({ value: cloneRecord(committed), values: Object.freeze([cloneRecord(committed)]), auditEvents: Object.freeze([evaluation.auditEvent, event]) });
    },
    getById: (approvalId): HumanApprovalRecord | undefined => {
      const record = read(approvalId);
      return record === undefined ? undefined : cloneRecord(record);
    },
    getAll: (): readonly HumanApprovalRecord[] => Object.freeze(records.map(cloneRecord)),
    listAuditEvents: (approvalId): readonly HumanApprovalAuditEvent[] => Object.freeze(auditEvents.filter((event) => approvalId === undefined || event.approvalId === approvalId).map((event) => structuredClone(event) as HumanApprovalAuditEvent)),
    clear: (): HumanApprovalResult => {
      records = Object.freeze([]);
      auditEvents = Object.freeze([]);
      return result();
    },
  });
  return service;
};
