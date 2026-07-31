import type { AiConfig } from '../config/index.js';
import {
  MODEL_ROUTING_SCHEMA_VERSION,
  createModelRoutingError,
  createModelRoutingMetadata,
  deterministicModelRoutingAuditEventId,
  type ModelProfile,
  type ModelRoute,
  type ModelRouteRequest,
  type ModelRouteResult,
  type ModelRoutingAuditEvent,
  type ModelRoutingError,
  type ModelRoutingMetadata,
  type ModelRoutingPolicy,
  type ModelRoutingWarning,
} from './model-routing-models.js';
import { DEFAULT_MODEL_ROUTING_POLICY } from './model-routing-policy.js';
import { validateModelProfile, validateModelRouteRequest, validateModelRoutingPolicy } from './model-routing-validation.js';
import type { AiProviderDescriptor, AiProviderRegistry } from './provider.types.js';

export type ModelRouter = Readonly<{
  routeModel(request: ModelRouteRequest): ModelRouteResult;
  listProfiles(): readonly ModelProfile[];
  listAuditEvents(requestId?: string): readonly ModelRoutingAuditEvent[];
  clearAuditEvents(): void;
}>;

const normalizeId = (value: string): string => value.trim().toLowerCase();

const cloneProfile = (profile: ModelProfile): ModelProfile => structuredClone(profile) as ModelProfile;

const cloneRoute = (route: ModelRoute): ModelRoute => structuredClone(route) as ModelRoute;

const policyProviderSet = (providers: readonly string[] | undefined): ReadonlySet<string> | undefined =>
  providers === undefined ? undefined : new Set(providers.map(normalizeId));

const auditEventFor = (
  events: readonly ModelRoutingAuditEvent[],
  requestId: string,
  timestamp: string,
  decision: ModelRouteResult['decision'],
  safeSummary: string,
  metadata: ModelRoutingMetadata = Object.freeze({}),
): ModelRoutingAuditEvent => {
  const sequence = events.filter((event) => event.requestId === requestId).length + 1;
  return Object.freeze({
    eventId: deterministicModelRoutingAuditEventId(requestId, sequence),
    requestId,
    sequence,
    eventType: decision === 'selected' ? 'model.route.selected' : 'model.route.denied',
    decision,
    timestamp,
    safeSummary,
    metadata: createModelRoutingMetadata(metadata),
  });
};

const result = (details: Readonly<{
  events: readonly ModelRoutingAuditEvent[];
  request: ModelRouteRequest;
  decision: ModelRouteResult['decision'];
  route?: ModelRoute;
  candidates?: readonly ModelRoute[];
  warnings?: readonly ModelRoutingWarning[];
  errors?: readonly ModelRoutingError[];
  metadata?: ModelRoutingMetadata;
}>): ModelRouteResult => {
  const auditEvent = auditEventFor(
    details.events,
    details.request.requestId,
    details.request.timestamp,
    details.decision,
    details.decision === 'selected' ? 'Model route selected.' : 'Model route denied.',
    details.metadata,
  );
  return Object.freeze({
    ok: details.decision === 'selected' && details.route !== undefined && (details.errors?.length ?? 0) === 0,
    decision: details.decision,
    ...(details.route === undefined ? {} : { route: cloneRoute(details.route) }),
    candidates: Object.freeze([...(details.candidates ?? [])].map(cloneRoute)),
    warnings: Object.freeze([...(details.warnings ?? [])]),
    errors: Object.freeze([...(details.errors ?? [])]),
    auditEvent,
    metadata: createModelRoutingMetadata(details.metadata),
  });
};

export const createModelProfileFromProviderDescriptor = (
  descriptor: Omit<AiProviderDescriptor, 'factory'>,
  priority: number,
): ModelProfile => Object.freeze({
  schemaVersion: MODEL_ROUTING_SCHEMA_VERSION,
  profileId: `model.profile.${normalizeId(descriptor.name)}.${normalizeId(descriptor.defaultModel ?? 'default')}`,
  providerId: normalizeId(descriptor.name),
  modelId: descriptor.defaultModel ?? `${normalizeId(descriptor.name)}.default`,
  capabilities: Object.freeze([...descriptor.capabilities]),
  contextWindowTokens: 8_192,
  maxOutputTokens: 2_048,
  priority,
  enabled: descriptor.name !== 'noop',
  metadata: createModelRoutingMetadata({ providerDescriptor: true }),
});

const estimateCostUsd = (profile: ModelProfile, inputTokens: number, outputTokens: number): number | undefined => {
  if (profile.inputCostPerMillionTokens === undefined && profile.outputCostPerMillionTokens === undefined) return undefined;
  const inputCost = (inputTokens / 1_000_000) * (profile.inputCostPerMillionTokens ?? 0);
  const outputCost = (outputTokens / 1_000_000) * (profile.outputCostPerMillionTokens ?? 0);
  return Number((inputCost + outputCost).toFixed(8));
};

const providerAllowed = (profile: ModelProfile, policy: ModelRoutingPolicy): boolean => {
  const providerId = normalizeId(profile.providerId);
  if (policy.deniedProviders.map(normalizeId).includes(providerId)) return false;
  const allowedProviders = policyProviderSet(policy.allowedProviders);
  return allowedProviders === undefined || allowedProviders.has(providerId);
};

const requestProviderDeniedByPolicy = (request: ModelRouteRequest, policy: ModelRoutingPolicy): boolean => {
  if (request.preferredProviderId === undefined) return false;
  const providerId = normalizeId(request.preferredProviderId);
  if (policy.deniedProviders.map(normalizeId).includes(providerId)) return true;
  const allowedProviders = policyProviderSet(policy.allowedProviders);
  return allowedProviders !== undefined && !allowedProviders.has(providerId);
};

const canConsiderProfile = (profile: ModelProfile, request: ModelRouteRequest, policy: ModelRoutingPolicy): boolean => {
  if (!profile.enabled || !providerAllowed(profile, policy)) return false;
  if (request.requiredCapabilities.some((capability) => !profile.capabilities.includes(capability))) return false;
  if (request.preferredProviderId === undefined) return true;
  const preferredProviderId = normalizeId(request.preferredProviderId);
  if (!request.allowFallback || policy.fallbackMode === 'none') return normalizeId(profile.providerId) === preferredProviderId && (request.preferredModelId === undefined || profile.modelId === request.preferredModelId);
  if (policy.fallbackMode === 'same-provider') return normalizeId(profile.providerId) === preferredProviderId;
  return true;
};

const routeFromProfile = (profile: ModelProfile, request: ModelRouteRequest): ModelRoute | undefined => {
  const estimatedTotalTokens = request.estimatedInputTokens + request.requestedOutputTokens;
  if (request.requestedOutputTokens > profile.maxOutputTokens) return undefined;
  if (estimatedTotalTokens > profile.contextWindowTokens) return undefined;
  const providerMatches = request.preferredProviderId !== undefined && normalizeId(profile.providerId) === normalizeId(request.preferredProviderId);
  const modelMatches = request.preferredModelId !== undefined && profile.modelId === request.preferredModelId;
  const fallbackRank = providerMatches && (request.preferredModelId === undefined || modelMatches) ? 0 : providerMatches ? 1 : 2;
  return Object.freeze({
    providerId: normalizeId(profile.providerId),
    modelId: profile.modelId,
    profileId: profile.profileId,
    capabilities: Object.freeze([...profile.capabilities]),
    contextWindowTokens: profile.contextWindowTokens,
    maxOutputTokens: profile.maxOutputTokens,
    estimatedInputTokens: request.estimatedInputTokens,
    reservedOutputTokens: request.requestedOutputTokens,
    estimatedTotalTokens,
    ...(estimateCostUsd(profile, request.estimatedInputTokens, request.requestedOutputTokens) === undefined ? {} : { estimatedCostUsd: estimateCostUsd(profile, request.estimatedInputTokens, request.requestedOutputTokens) }),
    fallbackRank,
    metadata: createModelRoutingMetadata({ task: request.task }),
  });
};

const buildProfiles = (registry: AiProviderRegistry, profiles: readonly ModelProfile[]): readonly ModelProfile[] => {
  if (profiles.length > 0) return Object.freeze(profiles.map(cloneProfile));
  return Object.freeze(registry.list().map((descriptor, index) => createModelProfileFromProviderDescriptor(descriptor, index + 1)));
};

const profilePriority = (profiles: readonly ModelProfile[], profileId: string): number =>
  profiles.find((profile) => profile.profileId === profileId)?.priority ?? Number.MAX_SAFE_INTEGER;

export const applyModelRouteToAiConfig = (config: AiConfig, route: ModelRoute): AiConfig => Object.freeze({
  ...config,
  provider: Object.freeze({
    ...config.provider,
    name: route.providerId,
    model: route.modelId,
    maxTokens: Math.min(config.provider.maxTokens, route.reservedOutputTokens),
  }),
});

export const createModelRouter = (
  registry: AiProviderRegistry,
  profiles: readonly ModelProfile[] = Object.freeze([]),
  policy: ModelRoutingPolicy = DEFAULT_MODEL_ROUTING_POLICY,
): ModelRouter => {
  let auditEvents = Object.freeze([] as ModelRoutingAuditEvent[]);
  const appendAudit = (event: ModelRoutingAuditEvent): void => {
    auditEvents = Object.freeze([...auditEvents, event].sort((left, right) => left.requestId.localeCompare(right.requestId) || left.sequence - right.sequence));
  };
  const resolvedProfiles = buildProfiles(registry, profiles);

  return Object.freeze({
    routeModel: (request): ModelRouteResult => {
      const policyValidation = validateModelRoutingPolicy(policy);
      if (!policyValidation.valid) {
        const denied = result({ events: auditEvents, request, decision: 'denied', errors: policyValidation.errors, metadata: { policyId: policy.policyId } });
        appendAudit(denied.auditEvent);
        return denied;
      }
      const requestValidation = validateModelRouteRequest(request);
      if (!requestValidation.valid) {
        const denied = result({ events: auditEvents, request, decision: 'denied', errors: requestValidation.errors, metadata: { policyId: policy.policyId } });
        appendAudit(denied.auditEvent);
        return denied;
      }
      const profileErrors = resolvedProfiles.flatMap((profile) => validateModelProfile(profile).errors);
      if (profileErrors.length > 0) {
        const denied = result({ events: auditEvents, request, decision: 'denied', errors: profileErrors, metadata: { policyId: policy.policyId } });
        appendAudit(denied.auditEvent);
        return denied;
      }
      if (requestProviderDeniedByPolicy(request, policy)) {
        const denied = result({ events: auditEvents, request, decision: 'denied', errors: Object.freeze([createModelRoutingError('MODEL_ROUTING_POLICY_DENIED', 'Preferred provider is denied by routing policy.')]), metadata: { policyId: policy.policyId } });
        appendAudit(denied.auditEvent);
        return denied;
      }
      if (request.estimatedInputTokens > policy.maximumInputTokens) {
        const denied = result({ events: auditEvents, request, decision: 'denied', errors: Object.freeze([createModelRoutingError('MODEL_ROUTING_INPUT_BUDGET_DENIED', 'Estimated input tokens exceed routing policy.')]), metadata: { policyId: policy.policyId } });
        appendAudit(denied.auditEvent);
        return denied;
      }
      if (request.requestedOutputTokens > policy.maximumOutputTokens || request.estimatedInputTokens + request.requestedOutputTokens > policy.maximumTotalTokens) {
        const denied = result({ events: auditEvents, request, decision: 'denied', errors: Object.freeze([createModelRoutingError('MODEL_ROUTING_TOTAL_BUDGET_DENIED', 'Estimated total tokens exceed routing policy.')]), metadata: { policyId: policy.policyId } });
        appendAudit(denied.auditEvent);
        return denied;
      }

      const candidates = resolvedProfiles
        .filter((profile) => canConsiderProfile(profile, request, policy))
        .map((profile) => routeFromProfile(profile, request))
        .filter((route): route is ModelRoute => route !== undefined)
        .filter((route) => policy.maximumEstimatedCostUsd === undefined || route.estimatedCostUsd === undefined || route.estimatedCostUsd <= policy.maximumEstimatedCostUsd)
        .sort((left, right) => left.fallbackRank - right.fallbackRank || profilePriority(resolvedProfiles, left.profileId) - profilePriority(resolvedProfiles, right.profileId) || (left.estimatedCostUsd ?? Number.POSITIVE_INFINITY) - (right.estimatedCostUsd ?? Number.POSITIVE_INFINITY) || left.providerId.localeCompare(right.providerId) || left.modelId.localeCompare(right.modelId));

      const selected = candidates[0];
      if (selected === undefined) {
        const denied = result({ events: auditEvents, request, decision: 'denied', candidates, errors: Object.freeze([createModelRoutingError('MODEL_ROUTING_NO_CANDIDATE', 'No model route satisfied the request and policy.')]), metadata: { policyId: policy.policyId } });
        appendAudit(denied.auditEvent);
        return denied;
      }
      const selectedResult = result({ events: auditEvents, request, decision: 'selected', route: selected, candidates, metadata: { policyId: policy.policyId, providerId: selected.providerId, modelId: selected.modelId } });
      appendAudit(selectedResult.auditEvent);
      return selectedResult;
    },
    listProfiles: (): readonly ModelProfile[] => Object.freeze(resolvedProfiles.map(cloneProfile)),
    listAuditEvents: (requestId): readonly ModelRoutingAuditEvent[] => Object.freeze(auditEvents.filter((event) => requestId === undefined || event.requestId === requestId).map((event) => structuredClone(event) as ModelRoutingAuditEvent)),
    clearAuditEvents: (): void => {
      auditEvents = Object.freeze([]);
    },
  });
};
