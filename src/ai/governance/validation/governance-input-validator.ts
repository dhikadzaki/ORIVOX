import type { GovernanceEngineInput } from '../engine/governance-engine.js';
import type { GovernanceError, GovernanceMetadata, GovernanceWarning } from '../models/index.js';
import { validateGovernanceSecurity } from './governance-security-validator.js';
import { validationError, type GovernanceInputValidationResult } from './governance-validation-result.js';

const sanitizeMetadata = (metadata: GovernanceMetadata | undefined): GovernanceMetadata => {
  if (metadata === undefined) return Object.freeze({});
  const safe: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(metadata).sort(([left], [right]) => left.localeCompare(right))) {
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') safe[key] = value;
  }
  return Object.freeze(safe);
};

const hasExecutionIdSource = (input: GovernanceEngineInput): boolean =>
  input.timeline?.executionId !== undefined
  || input.metrics?.executionId !== undefined
  || input.diagnostics?.executionId !== undefined
  || input.report?.executionId !== undefined;

export const validateGovernanceInput = (input: GovernanceEngineInput): GovernanceInputValidationResult => {
  const warnings: GovernanceWarning[] = [];
  const errors: GovernanceError[] = [];
  if (input.policy === undefined && input.registry === undefined) {
    errors.push(validationError('GOVERNANCE_INPUT_POLICY_MISSING', 'Governance input requires a policy or policy registry.', 'policy'));
  }
  if (!hasExecutionIdSource(input)) {
    errors.push(validationError('GOVERNANCE_INPUT_EXECUTION_ID_MISSING', 'Governance input requires an execution ID source.', 'executionId'));
  }
  const metadata = sanitizeMetadata(input.metadata);
  const security = validateGovernanceSecurity({ metadata });
  warnings.push(...security.warnings);
  errors.push(...security.errors);
  return Object.freeze({
    valid: errors.length === 0,
    warnings: Object.freeze(warnings),
    errors: Object.freeze(errors),
    safeMetadata: metadata,
  });
};
