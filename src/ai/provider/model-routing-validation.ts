import {
  MODEL_ROUTING_SCHEMA_VERSION,
  createModelRoutingError,
  isModelRoutingMetadata,
  type ModelProfile,
  type ModelRouteRequest,
  type ModelRoutingError,
  type ModelRoutingPolicy,
} from './model-routing-models.js';
import type { AiProviderCapability } from './provider.types.js';

export type ModelRoutingValidationResult = Readonly<{
  valid: boolean;
  errors: readonly ModelRoutingError[];
}>;

const AI_PROVIDER_CAPABILITIES = Object.freeze([
  'chat',
  'structured-output',
  'streaming',
  'embedding',
  'tool-calling',
] as const satisfies readonly AiProviderCapability[]);

const ISO_TIMESTAMP_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/u;

const validationResult = (errors: readonly ModelRoutingError[]): ModelRoutingValidationResult => Object.freeze({
  valid: errors.length === 0,
  errors: Object.freeze([...errors]),
});

const isNonEmptyString = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;

const isStrictIsoTimestamp = (value: unknown): value is string => {
  if (typeof value !== 'string' || !ISO_TIMESTAMP_PATTERN.test(value)) return false;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString() === value;
};

const isPositiveInteger = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value > 0;

const isNonNegativeNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0;

const isCapability = (value: unknown): value is AiProviderCapability =>
  typeof value === 'string' && AI_PROVIDER_CAPABILITIES.includes(value as AiProviderCapability);

const requiredString = (value: string | undefined, field: string, errors: ModelRoutingError[]): void => {
  if (!isNonEmptyString(value)) errors.push(createModelRoutingError('MODEL_ROUTING_FIELD_REQUIRED', `${field} is required.`));
};

const validateCapabilities = (capabilities: readonly AiProviderCapability[] | undefined, field: string, errors: ModelRoutingError[]): void => {
  if (!Array.isArray(capabilities)) {
    errors.push(createModelRoutingError('MODEL_ROUTING_CAPABILITIES_INVALID', `${field} must be an array.`));
    return;
  }
  for (const capability of capabilities) if (!isCapability(capability)) errors.push(createModelRoutingError('MODEL_ROUTING_CAPABILITY_INVALID', `${field} contains an invalid capability.`));
  if (new Set(capabilities).size !== capabilities.length) errors.push(createModelRoutingError('MODEL_ROUTING_CAPABILITY_DUPLICATE', `${field} contains duplicate capabilities.`));
};

export const validateModelProfile = (profile: ModelProfile): ModelRoutingValidationResult => {
  const errors: ModelRoutingError[] = [];
  if (profile.schemaVersion !== MODEL_ROUTING_SCHEMA_VERSION) errors.push(createModelRoutingError('MODEL_ROUTING_SCHEMA_INVALID', 'Model profile schemaVersion is invalid.'));
  requiredString(profile.profileId, 'profileId', errors);
  requiredString(profile.providerId, 'providerId', errors);
  requiredString(profile.modelId, 'modelId', errors);
  validateCapabilities(profile.capabilities, 'capabilities', errors);
  if (!isPositiveInteger(profile.contextWindowTokens)) errors.push(createModelRoutingError('MODEL_ROUTING_CONTEXT_WINDOW_INVALID', 'contextWindowTokens must be a positive integer.'));
  if (!isPositiveInteger(profile.maxOutputTokens)) errors.push(createModelRoutingError('MODEL_ROUTING_OUTPUT_LIMIT_INVALID', 'maxOutputTokens must be a positive integer.'));
  if (isPositiveInteger(profile.contextWindowTokens) && isPositiveInteger(profile.maxOutputTokens) && profile.maxOutputTokens > profile.contextWindowTokens) errors.push(createModelRoutingError('MODEL_ROUTING_OUTPUT_LIMIT_INVALID', 'maxOutputTokens must not exceed contextWindowTokens.'));
  if (profile.inputCostPerMillionTokens !== undefined && !isNonNegativeNumber(profile.inputCostPerMillionTokens)) errors.push(createModelRoutingError('MODEL_ROUTING_COST_INVALID', 'inputCostPerMillionTokens must be non-negative.'));
  if (profile.outputCostPerMillionTokens !== undefined && !isNonNegativeNumber(profile.outputCostPerMillionTokens)) errors.push(createModelRoutingError('MODEL_ROUTING_COST_INVALID', 'outputCostPerMillionTokens must be non-negative.'));
  if (!isPositiveInteger(profile.priority)) errors.push(createModelRoutingError('MODEL_ROUTING_PRIORITY_INVALID', 'priority must be a positive integer.'));
  if (typeof profile.enabled !== 'boolean') errors.push(createModelRoutingError('MODEL_ROUTING_ENABLED_INVALID', 'enabled must be boolean.'));
  if (!isModelRoutingMetadata(profile.metadata)) errors.push(createModelRoutingError('MODEL_ROUTING_METADATA_INVALID', 'Model profile metadata is invalid.'));
  return validationResult(errors);
};

export const validateModelRoutingPolicy = (policy: ModelRoutingPolicy): ModelRoutingValidationResult => {
  const errors: ModelRoutingError[] = [];
  if (policy.schemaVersion !== MODEL_ROUTING_SCHEMA_VERSION) errors.push(createModelRoutingError('MODEL_ROUTING_SCHEMA_INVALID', 'Model routing policy schemaVersion is invalid.'));
  requiredString(policy.policyId, 'policyId', errors);
  if (policy.defaultDecision !== 'deny') errors.push(createModelRoutingError('MODEL_ROUTING_POLICY_INVALID', 'Model routing defaultDecision must be deny.'));
  if (policy.allowedProviders !== undefined && (!Array.isArray(policy.allowedProviders) || policy.allowedProviders.some((provider) => !isNonEmptyString(provider)))) errors.push(createModelRoutingError('MODEL_ROUTING_POLICY_INVALID', 'allowedProviders must contain non-empty provider IDs.'));
  if (!Array.isArray(policy.deniedProviders) || policy.deniedProviders.some((provider) => !isNonEmptyString(provider))) errors.push(createModelRoutingError('MODEL_ROUTING_POLICY_INVALID', 'deniedProviders must contain non-empty provider IDs.'));
  if (!isPositiveInteger(policy.maximumInputTokens)) errors.push(createModelRoutingError('MODEL_ROUTING_INPUT_LIMIT_INVALID', 'maximumInputTokens must be a positive integer.'));
  if (!isPositiveInteger(policy.maximumOutputTokens)) errors.push(createModelRoutingError('MODEL_ROUTING_OUTPUT_LIMIT_INVALID', 'maximumOutputTokens must be a positive integer.'));
  if (!isPositiveInteger(policy.maximumTotalTokens)) errors.push(createModelRoutingError('MODEL_ROUTING_TOTAL_LIMIT_INVALID', 'maximumTotalTokens must be a positive integer.'));
  if (policy.maximumEstimatedCostUsd !== undefined && !isNonNegativeNumber(policy.maximumEstimatedCostUsd)) errors.push(createModelRoutingError('MODEL_ROUTING_COST_INVALID', 'maximumEstimatedCostUsd must be non-negative.'));
  if (policy.fallbackMode !== 'none' && policy.fallbackMode !== 'same-provider' && policy.fallbackMode !== 'any-provider') errors.push(createModelRoutingError('MODEL_ROUTING_FALLBACK_INVALID', 'fallbackMode is invalid.'));
  if (!isModelRoutingMetadata(policy.metadata)) errors.push(createModelRoutingError('MODEL_ROUTING_METADATA_INVALID', 'Model routing policy metadata is invalid.'));
  return validationResult(errors);
};

export const validateModelRouteRequest = (request: ModelRouteRequest): ModelRoutingValidationResult => {
  const errors: ModelRoutingError[] = [];
  requiredString(request.requestId, 'requestId', errors);
  if (request.task !== 'requirements-enrichment' && request.task !== 'chat' && request.task !== 'structured-output' && request.task !== 'streaming' && request.task !== 'embedding' && request.task !== 'tool-calling') errors.push(createModelRoutingError('MODEL_ROUTING_TASK_INVALID', 'Model routing task is invalid.'));
  validateCapabilities(request.requiredCapabilities, 'requiredCapabilities', errors);
  if (request.preferredProviderId !== undefined && !isNonEmptyString(request.preferredProviderId)) errors.push(createModelRoutingError('MODEL_ROUTING_PROVIDER_INVALID', 'preferredProviderId must be non-empty.'));
  if (request.preferredModelId !== undefined && !isNonEmptyString(request.preferredModelId)) errors.push(createModelRoutingError('MODEL_ROUTING_MODEL_INVALID', 'preferredModelId must be non-empty.'));
  if (!isPositiveInteger(request.estimatedInputTokens)) errors.push(createModelRoutingError('MODEL_ROUTING_INPUT_LIMIT_INVALID', 'estimatedInputTokens must be a positive integer.'));
  if (!isPositiveInteger(request.requestedOutputTokens)) errors.push(createModelRoutingError('MODEL_ROUTING_OUTPUT_LIMIT_INVALID', 'requestedOutputTokens must be a positive integer.'));
  if (typeof request.allowFallback !== 'boolean') errors.push(createModelRoutingError('MODEL_ROUTING_FALLBACK_INVALID', 'allowFallback must be boolean.'));
  if (!isStrictIsoTimestamp(request.timestamp)) errors.push(createModelRoutingError('MODEL_ROUTING_TIMESTAMP_INVALID', 'timestamp must be a canonical ISO timestamp.'));
  if (!isModelRoutingMetadata(request.metadata)) errors.push(createModelRoutingError('MODEL_ROUTING_METADATA_INVALID', 'Model routing request metadata is invalid.'));
  return validationResult(errors);
};
