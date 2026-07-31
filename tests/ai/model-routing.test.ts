import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  DEFAULT_AI_CONFIG,
  MODEL_ROUTING_SCHEMA_VERSION,
  applyModelRouteToAiConfig,
  createAiProviderRegistry,
  createModelBudgetController,
  createModelRouter,
  createModelRoutingMetadata,
  createModelRoutingPolicy,
  validateModelRouteRequest,
  type AiProvider,
  type AiProviderCapability,
  type AiRequest,
  type AiResponse,
  type ModelProfile,
  type ModelRouteRequest,
} from '../../src/ai/index.js';

const NOW = '2026-01-01T00:00:00.000Z';
const LATER = '2026-01-01T00:01:00.000Z';

const noopProvider = (name: string, capabilities: readonly AiProviderCapability[]): AiProvider => ({
  name,
  config: DEFAULT_AI_CONFIG,
  isAvailable: () => true,
  getCapabilities: () => [...capabilities],
  health: async () => ({ available: true, configured: true, provider: name, capabilities: [...capabilities] }),
  chat: async (_request: AiRequest): Promise<AiResponse> => ({ content: 'ok', provider: name }),
});

const registryWith = (...providers: readonly [string, readonly AiProviderCapability[], string?][]) => {
  const registry = createAiProviderRegistry();
  for (const [name, capabilities, defaultModel] of providers) {
    registry.register({
      name,
      description: `${name} test provider`,
      capabilities: [...capabilities],
      defaultModel,
      factory: () => noopProvider(name, capabilities),
    });
  }
  return registry;
};

const profile = (overrides: Partial<ModelProfile> = {}): ModelProfile => ({
  schemaVersion: MODEL_ROUTING_SCHEMA_VERSION,
  profileId: 'model.profile.openai.primary',
  providerId: 'openai',
  modelId: 'gpt-test',
  capabilities: ['chat', 'structured-output'],
  contextWindowTokens: 8_192,
  maxOutputTokens: 1_024,
  inputCostPerMillionTokens: 1,
  outputCostPerMillionTokens: 2,
  priority: 1,
  enabled: true,
  metadata: createModelRoutingMetadata({ test: true }),
  ...overrides,
});

const request = (overrides: Partial<ModelRouteRequest> = {}): ModelRouteRequest => ({
  requestId: 'route.request.001',
  task: 'requirements-enrichment',
  requiredCapabilities: ['chat'],
  estimatedInputTokens: 1_000,
  requestedOutputTokens: 500,
  allowFallback: true,
  timestamp: NOW,
  metadata: createModelRoutingMetadata(),
  ...overrides,
});

describe('Model Router and Budget Controller', () => {
  it('selects a deterministic model route and applies it to AI config', () => {
    const router = createModelRouter(
      registryWith(['openai', ['chat', 'structured-output']], ['ollama', ['chat']]),
      [
        profile({ profileId: 'model.profile.ollama.fast', providerId: 'ollama', modelId: 'llama-test', capabilities: ['chat'], priority: 2 }),
        profile(),
      ],
    );

    const routed = router.routeModel(request({ preferredProviderId: 'openai', preferredModelId: 'gpt-test' }));

    assert.equal(routed.ok, true);
    assert.equal(routed.route?.providerId, 'openai');
    assert.equal(routed.route?.modelId, 'gpt-test');
    assert.equal(routed.auditEvent.eventType, 'model.route.selected');
    assert.equal(router.listAuditEvents('route.request.001').length, 1);

    assert(routed.route);
    const config = applyModelRouteToAiConfig(DEFAULT_AI_CONFIG, routed.route);
    assert.equal(config.provider.name, 'openai');
    assert.equal(config.provider.model, 'gpt-test');
    assert.equal(config.provider.maxTokens, 500);
  });

  it('does not fallback when the preferred provider is denied by policy', () => {
    const router = createModelRouter(
      registryWith(['openai', ['chat']], ['ollama', ['chat']]),
      [profile(), profile({ profileId: 'model.profile.ollama.safe', providerId: 'ollama', modelId: 'llama-safe', priority: 2 })],
      createModelRoutingPolicy({ deniedProviders: ['openai'], fallbackMode: 'any-provider' }),
    );

    const routed = router.routeModel(request({ preferredProviderId: 'openai', allowFallback: true }));

    assert.equal(routed.ok, false);
    assert.equal(routed.decision, 'denied');
    assert.equal(routed.errors[0]?.code, 'MODEL_ROUTING_POLICY_DENIED');
    assert.equal(routed.route, undefined);
  });

  it('falls back to another provider only for non-policy candidate misses', () => {
    const router = createModelRouter(
      registryWith(['openai', ['chat']], ['ollama', ['chat']]),
      [
        profile({ maxOutputTokens: 128, priority: 1 }),
        profile({ profileId: 'model.profile.ollama.large', providerId: 'ollama', modelId: 'llama-large', maxOutputTokens: 2_048, priority: 2 }),
      ],
    );

    const routed = router.routeModel(request({ preferredProviderId: 'openai', requestedOutputTokens: 512, allowFallback: true }));

    assert.equal(routed.ok, true);
    assert.equal(routed.route?.providerId, 'ollama');
    assert.equal(routed.route?.fallbackRank, 2);
  });

  it('denies invalid requests and over-budget routing before provider execution', () => {
    const invalid = validateModelRouteRequest(request({ timestamp: 'not-a-date' }));
    assert.equal(invalid.valid, false);
    assert.equal(invalid.errors[0]?.code, 'MODEL_ROUTING_TIMESTAMP_INVALID');

    const router = createModelRouter(
      registryWith(['openai', ['chat']]),
      [profile()],
      createModelRoutingPolicy({ maximumTotalTokens: 1_200 }),
    );
    const routed = router.routeModel(request({ estimatedInputTokens: 1_000, requestedOutputTokens: 500 }));

    assert.equal(routed.ok, false);
    assert.equal(routed.errors[0]?.code, 'MODEL_ROUTING_TOTAL_BUDGET_DENIED');
    assert.equal(routed.auditEvent.eventType, 'model.route.denied');
  });

  it('reserves, commits, releases, and clones model budget state', () => {
    const router = createModelRouter(registryWith(['openai', ['chat']]), [profile()]);
    const routed = router.routeModel(request());
    assert(routed.route);
    const budget = createModelBudgetController({ maximumTotalTokens: 2_000 });

    const reserved = budget.reserveBudget({
      reservationId: 'reservation.001',
      requestId: 'route.request.001',
      route: routed.route,
      timestamp: NOW,
    });
    assert.equal(reserved.ok, true);
    assert.equal(reserved.state.reservedInputTokens, 1_000);
    assert.equal(reserved.state.reservedOutputTokens, 500);

    const stateCopy = budget.getState();
    const copiedEntry = stateCopy.entries[0];
    assert(copiedEntry);
    (copiedEntry as { providerId: string }).providerId = 'mutated';
    assert.equal(budget.getState().entries[0]?.providerId, 'openai');

    const committed = budget.commitUsage({
      reservationId: 'reservation.001',
      timestamp: LATER,
      inputTokens: 900,
      outputTokens: 450,
    });
    assert.equal(committed.ok, true);
    assert.equal(committed.state.usedInputTokens, 900);
    assert.equal(committed.state.usedOutputTokens, 450);
    assert.equal(committed.state.reservedInputTokens, 0);
    assert.deepEqual(
      budget.listAuditEvents('route.request.001').map((event) => event.eventType),
      ['model.budget.reserved', 'model.budget.committed'],
    );

    const reservedAgain = budget.reserveBudget({
      reservationId: 'reservation.002',
      requestId: 'route.request.002',
      route: routed.route,
      timestamp: NOW,
    });
    assert.equal(reservedAgain.ok, false);
    assert.equal(reservedAgain.errors[0]?.code, 'MODEL_BUDGET_TOTAL_DENIED');

    const largerBudget = createModelBudgetController({ maximumTotalTokens: 3_000 });
    assert.equal(largerBudget.reserveBudget({ reservationId: 'reservation.003', requestId: 'route.request.003', route: routed.route, timestamp: NOW }).ok, true);
    const released = largerBudget.releaseReservation('reservation.003', LATER, 'Provider call skipped.');
    assert.equal(released.ok, true);
    assert.equal(released.value?.status, 'released');
    assert.equal(released.state.availableTokens, 3_000);
  });
});
