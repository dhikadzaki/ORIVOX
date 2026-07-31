import {
  MODEL_ROUTING_SCHEMA_VERSION,
  createModelRoutingMetadata,
  type ModelRoutingPolicy,
} from './model-routing-models.js';

export const DEFAULT_MODEL_ROUTING_POLICY: ModelRoutingPolicy = Object.freeze({
  schemaVersion: MODEL_ROUTING_SCHEMA_VERSION,
  policyId: 'model.routing.policy.default',
  defaultDecision: 'deny',
  deniedProviders: Object.freeze([]),
  maximumInputTokens: 64_000,
  maximumOutputTokens: 8_192,
  maximumTotalTokens: 64_000,
  fallbackMode: 'any-provider',
  metadata: createModelRoutingMetadata({ builtIn: true }),
});

export const createModelRoutingPolicy = (overrides: Partial<ModelRoutingPolicy> = Object.freeze({})): ModelRoutingPolicy => Object.freeze({
  ...DEFAULT_MODEL_ROUTING_POLICY,
  ...overrides,
  defaultDecision: 'deny',
  ...(overrides.allowedProviders === undefined ? {} : { allowedProviders: Object.freeze([...overrides.allowedProviders]) }),
  deniedProviders: Object.freeze([...(overrides.deniedProviders ?? DEFAULT_MODEL_ROUTING_POLICY.deniedProviders)]),
  metadata: createModelRoutingMetadata(overrides.metadata ?? DEFAULT_MODEL_ROUTING_POLICY.metadata),
});
