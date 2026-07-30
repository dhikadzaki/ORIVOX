import type { GovernanceError, GovernanceSnapshot, GovernanceWarning } from '../models/index.js';
import { validateGovernanceSecurity } from './governance-security-validator.js';
import { validateGovernanceSerialization } from './governance-serialization-validator.js';
import { createValidationResult, validationError, type GovernanceValidationResult } from './governance-validation-result.js';

const VALID_STATUSES = Object.freeze(['passed', 'warned', 'failed', 'blocked', 'needs_review', 'not_applicable']);
const VALID_DECISIONS = Object.freeze(['allow', 'allow_with_warnings', 'reject', 'block', 'send_to_review', 'no_decision']);

export const validateGovernanceOutput = (snapshot: GovernanceSnapshot): GovernanceValidationResult => {
  const warnings: GovernanceWarning[] = [];
  const errors: GovernanceError[] = [];
  if (snapshot.schemaVersion.trim().length === 0) errors.push(validationError('GOVERNANCE_OUTPUT_SCHEMA_MISSING', 'GovernanceSnapshot requires schemaVersion.', 'schemaVersion'));
  if (snapshot.executionId.trim().length === 0) errors.push(validationError('GOVERNANCE_OUTPUT_EXECUTION_ID_MISSING', 'GovernanceSnapshot requires executionId.', 'executionId'));
  if (!VALID_STATUSES.includes(snapshot.status)) errors.push(validationError('GOVERNANCE_OUTPUT_STATUS_INVALID', 'GovernanceSnapshot status is invalid.', 'status'));
  if (!VALID_DECISIONS.includes(snapshot.decision)) errors.push(validationError('GOVERNANCE_OUTPUT_DECISION_INVALID', 'GovernanceSnapshot decision is invalid.', 'decision'));
  if (snapshot.policy.id.trim().length === 0 || snapshot.policy.version.trim().length === 0) errors.push(validationError('GOVERNANCE_OUTPUT_POLICY_REF_INVALID', 'GovernanceSnapshot policy reference is invalid.', 'policy'));
  if (snapshot.approval.decision !== snapshot.decision) errors.push(validationError('GOVERNANCE_OUTPUT_APPROVAL_MISMATCH', 'Approval decision must match snapshot decision.', 'approval.decision'));
  if (snapshot.evidence.some((evidence) => !evidence.safe)) errors.push(validationError('GOVERNANCE_OUTPUT_EVIDENCE_UNSAFE', 'GovernanceSnapshot evidence must be safe.', 'evidence'));
  const security = validateGovernanceSecurity(snapshot);
  const serialization = validateGovernanceSerialization(snapshot);
  warnings.push(...security.warnings, ...serialization.warnings);
  errors.push(...security.errors, ...serialization.errors);
  return createValidationResult(warnings, errors);
};
