import { GOVERNANCE_GATE_ORDER, isGovernanceGateId } from '../gates/gate-order.js';
import type { GovernanceError, GovernanceEvidence, GovernancePolicy, GovernancePolicyRegistry, GovernanceProfile, GovernanceRequiredInput, GovernanceWarning } from '../models/index.js';

export type GovernancePolicyValidationResult = Readonly<{
  valid: boolean;
  warnings: readonly GovernanceWarning[];
  errors: readonly GovernanceError[];
}>;

const VALID_PROFILES: readonly GovernanceProfile[] = Object.freeze(['development', 'standard', 'strict', 'enterprise', 'regulated']);
const VALID_REQUIRED_INPUTS: readonly GovernanceRequiredInput[] = Object.freeze(['timeline', 'metrics', 'diagnostics', 'execution_report', 'policy']);

const evidence = (ref: string, label: string): GovernanceEvidence => Object.freeze({
  id: `policy:${ref}:${label}`,
  source: 'policy',
  ref,
  label,
  safe: true,
});

const warning = (code: string, message: string, ref: string): GovernanceWarning => Object.freeze({
  code,
  category: 'policy',
  severity: 'medium',
  message,
  evidence: Object.freeze([evidence(ref, code)]),
});

const error = (code: string, message: string, ref: string): GovernanceError => Object.freeze({
  code,
  category: 'policy',
  severity: 'high',
  message,
  recoverable: true,
  evidence: Object.freeze([evidence(ref, code)]),
});

const hasFunctionValue = (value: unknown, seen = new WeakSet<object>()): boolean => {
  if (typeof value === 'function') return true;
  if (value === null || typeof value !== 'object') return false;
  if (seen.has(value)) return false;
  seen.add(value);
  if (Array.isArray(value)) return value.some((item) => hasFunctionValue(item, seen));
  return Object.values(value as Readonly<Record<string, unknown>>).some((item) => hasFunctionValue(item, seen));
};

const validateNonNegative = (value: number | undefined, field: string, errors: GovernanceError[]): void => {
  if (value !== undefined && (!Number.isFinite(value) || value < 0)) {
    errors.push(error('GOVERNANCE_POLICY_THRESHOLD_INVALID', `${field} must be a non-negative finite number.`, field));
  }
};

export const validateGovernancePolicy = (policy: GovernancePolicy): GovernancePolicyValidationResult => {
  const warnings: GovernanceWarning[] = [];
  const errors: GovernanceError[] = [];
  if (policy.id.trim().length === 0) errors.push(error('GOVERNANCE_POLICY_ID_MISSING', 'Policy ID is required.', 'id'));
  if (policy.name.trim().length === 0) errors.push(error('GOVERNANCE_POLICY_NAME_MISSING', 'Policy name is required.', 'name'));
  if (policy.version.trim().length === 0) errors.push(error('GOVERNANCE_POLICY_VERSION_MISSING', 'Policy version is required.', 'version'));
  if (!['draft', 'active', 'deprecated', 'disabled'].includes(policy.status)) errors.push(error('GOVERNANCE_POLICY_STATUS_INVALID', 'Policy status is invalid.', 'status'));
  if (!VALID_PROFILES.includes(policy.profile)) errors.push(error('GOVERNANCE_POLICY_PROFILE_INVALID', 'Policy profile is invalid.', 'profile'));
  for (const input of policy.requiredInputs) {
    if (!VALID_REQUIRED_INPUTS.includes(input)) errors.push(error('GOVERNANCE_POLICY_INPUT_INVALID', `Required input '${input}' is invalid.`, input));
  }
  const seenGateIds = new Set<string>();
  for (const gate of policy.qualityGates) {
    if (!isGovernanceGateId(gate.gateId)) errors.push(error('GOVERNANCE_POLICY_GATE_UNKNOWN', `Unknown governance gate '${gate.gateId}'.`, gate.gateId));
    if (seenGateIds.has(gate.gateId)) errors.push(error('GOVERNANCE_POLICY_GATE_DUPLICATE', `Duplicate governance gate '${gate.gateId}'.`, gate.gateId));
    seenGateIds.add(gate.gateId);
    if (gate.required && !gate.enabled) errors.push(error('GOVERNANCE_POLICY_GATE_CONFLICT', `Gate '${gate.gateId}' cannot be required and disabled.`, gate.gateId));
  }
  if (policy.thresholds.minimumConfidenceScore !== undefined && (policy.thresholds.minimumConfidenceScore < 0 || policy.thresholds.minimumConfidenceScore > 1)) {
    errors.push(error('GOVERNANCE_POLICY_THRESHOLD_INVALID', 'minimumConfidenceScore must be between 0 and 1.', 'minimumConfidenceScore'));
  }
  validateNonNegative(policy.thresholds.maximumRetryCount, 'maximumRetryCount', errors);
  validateNonNegative(policy.thresholds.maximumFallbackCount, 'maximumFallbackCount', errors);
  validateNonNegative(policy.thresholds.maximumTokenUsage, 'maximumTokenUsage', errors);
  validateNonNegative(policy.thresholds.maximumExecutionDurationMs, 'maximumExecutionDurationMs', errors);
  validateNonNegative(policy.thresholds.maximumProviderLatencyMs, 'maximumProviderLatencyMs', errors);
  if (hasFunctionValue(policy)) errors.push(error('GOVERNANCE_POLICY_UNSAFE_VALUE', 'Policy must not contain function values.', policy.id));
  if (!GOVERNANCE_GATE_ORDER.some((gateId) => seenGateIds.has(gateId))) warnings.push(warning('GOVERNANCE_POLICY_NO_GATES', 'Policy does not define any known governance gates.', policy.id));
  return Object.freeze({ valid: errors.length === 0, warnings: Object.freeze(warnings), errors: Object.freeze(errors) });
};

export const validateGovernancePolicyRegistry = (registry: GovernancePolicyRegistry): GovernancePolicyValidationResult => {
  const warnings: GovernanceWarning[] = [];
  const errors: GovernanceError[] = [];
  if (registry.schemaVersion.trim().length === 0) errors.push(error('GOVERNANCE_POLICY_REGISTRY_SCHEMA_MISSING', 'Registry schema version is required.', 'schemaVersion'));
  if (registry.defaultPolicyId.trim().length === 0) errors.push(error('GOVERNANCE_POLICY_REGISTRY_DEFAULT_MISSING', 'Default policy ID is required.', 'defaultPolicyId'));
  const seenPolicyIds = new Set<string>();
  for (const policy of registry.policies) {
    if (seenPolicyIds.has(policy.id)) errors.push(error('GOVERNANCE_POLICY_DUPLICATE', `Duplicate governance policy '${policy.id}'.`, policy.id));
    seenPolicyIds.add(policy.id);
    const validation = validateGovernancePolicy(policy);
    warnings.push(...validation.warnings);
    errors.push(...validation.errors);
  }
  if (!seenPolicyIds.has(registry.defaultPolicyId)) errors.push(error('GOVERNANCE_POLICY_REGISTRY_DEFAULT_UNKNOWN', 'Default policy ID does not exist in registry.', registry.defaultPolicyId));
  return Object.freeze({ valid: errors.length === 0, warnings: Object.freeze(warnings), errors: Object.freeze(errors) });
};
