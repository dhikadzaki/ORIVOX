import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  DEFAULT_AI_CONFIG,
  EventCollector,
  EventSystemError,
  OBSERVABILITY_EVENT_NAMES,
  createAiConfidenceEngine,
  createAiContextBuilder,
  createAiEngine,
  createAiEnrichmentEngine,
  createAiProviderRegistry,
  createDefaultPromptTemplateRegistry,
  createEventFactory,
  createInMemoryEventBus,
  createNoopEventBus,
  createPromptBuilder,
  createResponseParser,
  createSafetyEngine,
  resolveEventPolicy,
  sanitizeEventPayload,
  type AiConfig,
  type AiProvider,
  type AiRequest,
  type AiResponse,
  type EventPayload,
  type ObservabilityEvent,
  type RequirementsEnrichmentOutput,
} from '../../src/ai/index.js';
import { runRequirementsPipeline } from '../../src/core/requirements/pipeline.js';

const clock = { now: () => new Date('2026-07-28T14:00:00.000Z') };

const nextId = () => {
  let index = 0;
  return () => `evt_${(index += 1).toString().padStart(2, '0')}`;
};

const config = (): AiConfig => ({
  ...DEFAULT_AI_CONFIG,
  provider: { ...DEFAULT_AI_CONFIG.provider, name: 'test-ai' },
  enrichment: {
    enabled: true,
    categories: ['executive-summary', 'risk-suggestion'],
    maxPerCategory: 10,
  },
});

const output = (): RequirementsEnrichmentOutput => ({
  templateId: 'requirements-enrichment',
  templateVersion: '1.0.0',
  executiveSummary: 'Order management system for customers and admins.',
  suggestions: {
    risks: [{ description: 'Admin order status changes need audit history.', evidence: ['Admin must update order status.'] }],
    missingRequirements: [],
    architectureSuggestions: [],
    technologySuggestions: [],
    improvementRecommendations: [],
    clarificationRecommendations: [],
  },
});

const requirements = () => runRequirementsPipeline([
  'Goal: Build an order management system.',
  'Problem Statement: Customers cannot track orders.',
  'Actors: Customer, Admin',
  'Functional Requirement: Customer must create orders.',
  'Functional Requirement: Admin must update order status.',
].join('\n'));

const provider = (calls: { chat: number }, fail = false): ((config: AiConfig) => AiProvider) =>
  (providerConfig) => ({
    name: providerConfig.provider.name,
    config: providerConfig,
    isAvailable: () => true,
    getCapabilities: () => ['chat'],
    health: async () => ({ available: true, configured: true, provider: providerConfig.provider.name, capabilities: ['chat'] }),
    chat: async (_request: AiRequest): Promise<AiResponse> => {
      calls.chat += 1;
      if (fail) throw new Error('provider token=secret failed');
      return {
        content: JSON.stringify(output()),
        provider: providerConfig.provider.name,
        model: 'fake-model',
        usage: { inputTokens: 11, outputTokens: 12, totalTokens: 23 },
        finishReason: 'stop',
      };
    },
  });

const engineWithEvents = (eventBus = createInMemoryEventBus({ clock, idGenerator: nextId() }), fail = false) => {
  const calls = { chat: 0 };
  let executionIndex = 0;
  const registry = createAiProviderRegistry();
  registry.register({ name: 'test-ai', description: 'Fake', capabilities: ['chat'], factory: provider(calls, fail) });
  return {
    calls,
    eventBus,
    engine: createAiEngine({
      contextBuilder: createAiContextBuilder(),
      promptBuilder: createPromptBuilder({ registry: createDefaultPromptTemplateRegistry() }),
      providerRegistry: registry,
      parser: createResponseParser(),
      safety: createSafetyEngine(),
      enrichment: createAiEnrichmentEngine(),
      confidence: createAiConfidenceEngine(),
      defaultConfig: config(),
      idGenerator: () => `exec_${(executionIndex += 1).toString().padStart(2, '0')}`,
      eventBus,
    }),
  };
};

describe('observability event system', () => {
  it('creates immutable event envelopes with deterministic sequence and timestamp', async () => {
    const bus = createInMemoryEventBus({ clock, idGenerator: nextId() });
    const events: ObservabilityEvent[] = [];
    bus.subscribe({ id: 'collector', handle: (event) => { events.push(event); } });
    const scope = bus.createExecutionScope('exec_01', { metadata: { traceLabel: 'test' } });

    await scope.publish(OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, { mode: 'ai-enabled' });
    await scope.publish(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, { stage: 'build-context' });

    assert.equal(events[0]?.id, 'evt_01');
    assert.equal(events[0]?.executionId, 'exec_01');
    assert.equal(events[0]?.sequence, 0);
    assert.equal(events[1]?.sequence, 1);
    assert.equal(events[0]?.timestamp, '2026-07-28T14:00:00.000Z');
    assert.equal(events[0]?.version, '1.0');
    assert.throws(() => { (events[0]?.payload as Record<string, unknown>).mode = 'mutated'; }, TypeError);
    assert.throws(() => { (events[0]?.metadata as Record<string, unknown>).traceLabel = 'mutated'; }, TypeError);
  });

  it('keeps execution sequence scopes independent', async () => {
    const bus = createInMemoryEventBus({ clock });
    const events: ObservabilityEvent[] = [];
    bus.subscribe({ id: 'all', handle: (event) => { events.push(event); } });
    await bus.createExecutionScope('left').publish(OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, { mode: 'ai-enabled' });
    await bus.createExecutionScope('right').publish(OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, { mode: 'ai-enabled' });

    assert.deepEqual(events.map((event) => [event.executionId, event.sequence]), [['left', 0], ['right', 0]]);
  });

  it('delivers matching subscribers in subscription order and supports unsubscribe', async () => {
    const bus = createInMemoryEventBus({ clock });
    const delivered: string[] = [];
    bus.subscribe({ id: 'first', filter: { categories: ['execution'] }, handle: () => { delivered.push('first'); } });
    const second = bus.subscribe({ id: 'second', filter: { names: [OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED] }, handle: () => { delivered.push('second'); } });
    bus.subscribe({ id: 'skip', filter: { severities: ['error'] }, handle: () => { delivered.push('skip'); } });

    await bus.createExecutionScope('exec').publish(OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, { mode: 'ai-enabled' });
    second.unsubscribe();
    await bus.createExecutionScope('exec2').publish(OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, { mode: 'ai-enabled' });

    assert.deepEqual(delivered, ['first', 'second', 'first']);
  });

  it('captures subscriber failures by default and fails publish in strict mode', async () => {
    const bus = createInMemoryEventBus({ clock });
    bus.subscribe({ id: 'bad', handle: () => { throw new Error('apiKey=secret'); } });
    const result = await bus.createExecutionScope('exec').publish(OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, { mode: 'ai-enabled' });

    assert.equal(result.failedSubscriberCount, 1);
    assert.match(result.subscriberFailures[0]?.message ?? '', /apiKey=\[REDACTED\]/u);

    const strict = createInMemoryEventBus({ clock, policy: { subscriberFailureMode: 'fail-publish' } });
    strict.subscribe({ id: 'bad', handle: () => { throw new Error('subscriber failed'); } });
    await assert.rejects(
      strict.createExecutionScope('exec').publish(OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, { mode: 'ai-enabled' }),
      EventSystemError
    );
  });

  it('collects events by execution with bounded retention and cleanup', async () => {
    const collector = new EventCollector({ policy: { collector: { maxEventsPerExecution: 2, maxExecutionCollections: 2, retentionMode: 'drop-oldest' } } });
    const bus = createInMemoryEventBus({ clock });
    bus.subscribe(collector.subscriber);
    const scope = bus.createExecutionScope('exec');
    await scope.publish(OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, { mode: 'ai-enabled' });
    await scope.publish(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, { stage: 'one' });
    await scope.publish(OBSERVABILITY_EVENT_NAMES.STAGE_COMPLETED, { stage: 'one', status: 'completed', durationMs: 1, warningCount: 0 });

    const snapshot = collector.getExecution('exec');
    assert.equal(snapshot.events.length, 2);
    assert.equal(snapshot.droppedCount, 1);
    assert.throws(() => { (snapshot.events as ObservabilityEvent[]).push(snapshot.events[0] as ObservabilityEvent); }, TypeError);
    assert.equal(collector.clearExecution('exec'), true);
    assert.equal(collector.getExecution('exec').events.length, 0);
  });

  it('rejects duplicate and out-of-order sequences in the collector', () => {
    const policy = resolveEventPolicy();
    const factory = createEventFactory({ executionId: 'exec', policy, source: 'test', clock, nextSequence: nextSequence([1, 1]) });
    const collector = new EventCollector();
    const first = factory.create(OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, { mode: 'ai-enabled' });
    const duplicate = factory.create(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, { stage: 'one' });
    collector.collect(first);
    assert.throws(() => collector.collect(duplicate), /Duplicate event sequence/u);

    const outOfOrderFactory = createEventFactory({ executionId: 'other', policy, source: 'test', clock, nextSequence: nextSequence([2, 1]) });
    const out = new EventCollector();
    out.collect(outOfOrderFactory.create(OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, { mode: 'ai-enabled' }));
    assert.throws(() => out.collect(outOfOrderFactory.create(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, { stage: 'late' })), /out of order/u);
  });

  it('sanitizes secrets, arrays, errors, circular objects, and leaves source data untouched', () => {
    const source: Record<string, unknown> = {
      apiKey: 'secret',
      nested: { authorization: 'Bearer secret', safe: 'ok' },
      list: [{ password: 'secret' }],
      error: new Error('safe message'),
      unicode: 'Halo dunia',
      safeLabel: 'Bearer abc123',
    };
    source.self = source;

    const sanitized = sanitizeEventPayload(source, resolveEventPolicy());

    assert.equal(sanitized.apiKey, '[REDACTED]');
    assert.equal((sanitized.nested as Record<string, unknown>).authorization, '[REDACTED]');
    assert.equal(((sanitized.list as readonly Record<string, unknown>[])[0]?.password), '[REDACTED]');
    assert.equal((sanitized.error as Record<string, unknown>).message, 'safe message');
    assert.equal('stack' in (sanitized.error as Record<string, unknown>), false);
    assert.equal(sanitized.unicode, 'Halo dunia');
    assert.equal(sanitized.safeLabel, 'Bearer [REDACTED]');
    assert.equal(source.apiKey, 'secret');
  });

  it('validates unknown names, unsupported values, excessive depth, and oversized payloads', async () => {
    const bus = createInMemoryEventBus({ clock, policy: { maximumPayloadBytes: 20 } });
    const base = {
      id: 'evt_bad',
      name: OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED,
      version: '1.0',
      category: 'execution',
      executionId: 'exec',
      sequence: 0,
      timestamp: '2026-07-28T14:00:00.000Z',
      source: 'test',
      severity: 'info',
      metadata: {},
    } as const;

    await assert.rejects(bus.publish({ ...base, name: 'unknown.event', payload: {} } as unknown as ObservabilityEvent), EventSystemError);
    await assert.rejects(bus.publish({ ...base, payload: { value: Number.NaN } } as ObservabilityEvent), EventSystemError);
    await assert.rejects(bus.publish({ ...base, payload: { value: Number.POSITIVE_INFINITY } } as ObservabilityEvent), EventSystemError);
    await assert.rejects(bus.publish({ ...base, payload: { value: () => undefined } as unknown as EventPayload } as ObservabilityEvent), EventSystemError);
    await assert.rejects(bus.publish({ ...base, payload: { deep: { a: { b: { c: { d: { e: { f: 'x' } } } } } } } } as ObservabilityEvent), EventSystemError);
    await assert.rejects(bus.publish({ ...base, payload: { large: 'x'.repeat(100) } } as ObservabilityEvent), EventSystemError);
    await assert.rejects(bus.publish({ ...base, payload: { constructor: 'bad' } } as ObservabilityEvent), EventSystemError);
  });

  it('noop event bus accepts publication without retention or subscribers', async () => {
    const bus = createNoopEventBus({ clock });
    let called = false;
    bus.subscribe({ id: 'never', handle: () => { called = true; } });
    const result = await bus.createExecutionScope('exec').publish(OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, { mode: 'ai-enabled' });

    assert.equal(result.deliveredCount, 0);
    assert.equal(called, false);
  });

  it('AiEngine emits ordered lifecycle events without raw prompt or provider payload', async () => {
    const collector = new EventCollector();
    const eventBus = createInMemoryEventBus({ clock, idGenerator: nextId() });
    eventBus.subscribe(collector.subscriber);
    const original = requirements();
    const snapshot = JSON.stringify(original);
    const { engine } = engineWithEvents(eventBus);

    const result = await engine.execute({ requirements: original });
    const events = collector.getExecution(result.executionId).events;
    const names = events.map((event) => event.name);

    assert.equal(names[0], OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED);
    assert.equal(names.filter((name) => terminalNames.has(name)).length, 1);
    assert(names.includes(OBSERVABILITY_EVENT_NAMES.PROVIDER_COMPLETED));
    assert(names.includes(OBSERVABILITY_EVENT_NAMES.PARSER_COMPLETED));
    assert(names.includes(OBSERVABILITY_EVENT_NAMES.SAFETY_POSTFLIGHT_COMPLETED));
    assert(names.includes(OBSERVABILITY_EVENT_NAMES.ENRICHMENT_COMPLETED));
    assert(names.includes(OBSERVABILITY_EVENT_NAMES.CONFIDENCE_COMPLETED));
    assert.equal(JSON.stringify(original), snapshot);
    const eventJson = JSON.stringify(events);
    assert.equal(eventJson.includes('Return only JSON'), false);
    assert.equal(eventJson.includes(JSON.stringify(output())), false);
  });

  it('AiEngine emits provider failure, fallback, skipped stages, and one terminal event', async () => {
    const collector = new EventCollector();
    const eventBus = createInMemoryEventBus({ clock, idGenerator: nextId() });
    eventBus.subscribe(collector.subscriber);
    const { engine } = engineWithEvents(eventBus, true);

    const result = await engine.execute({ requirements: requirements() });
    const names = collector.getExecution(result.executionId).events.map((event) => event.name);

    assert.equal(result.status, 'deterministic-fallback');
    assert(names.includes(OBSERVABILITY_EVENT_NAMES.PROVIDER_FAILED));
    assert(names.includes(OBSERVABILITY_EVENT_NAMES.EXECUTION_FALLBACK_ACTIVATED));
    assert(names.includes(OBSERVABILITY_EVENT_NAMES.STAGE_SKIPPED));
    assert.equal(names.filter((name) => terminalNames.has(name)).length, 1);
  });

  it('subscriber failure does not corrupt AiEngine execution and concurrent executions stay isolated', async () => {
    const collector = new EventCollector();
    const eventBus = createInMemoryEventBus({ clock });
    eventBus.subscribe(collector.subscriber);
    eventBus.subscribe({ id: 'bad', handle: () => { throw new Error('subscriber failed'); } });
    const { engine } = engineWithEvents(eventBus);

    const [left, right] = await Promise.all([
      engine.execute({ requirements: requirements(), metadata: { requestId: 'left' } }),
      engine.execute({ requirements: requirements(), metadata: { requestId: 'right' } }),
    ]);

    assert.match(left.status, /completed/u);
    assert.match(right.status, /completed/u);
    assert.notEqual(left.executionId, right.executionId);
    assert(collector.getExecution(left.executionId).events.every((event) => event.executionId === left.executionId));
    assert(collector.getExecution(right.executionId).events.every((event) => event.executionId === right.executionId));
    collector.clearExecution(left.executionId);
    assert.equal(collector.getExecution(left.executionId).events.length, 0);
    assert(collector.getExecution(right.executionId).events.length > 0);
  });
});

const terminalNames = new Set<string>([
  OBSERVABILITY_EVENT_NAMES.EXECUTION_COMPLETED,
  OBSERVABILITY_EVENT_NAMES.EXECUTION_COMPLETED_WITH_WARNINGS,
  OBSERVABILITY_EVENT_NAMES.EXECUTION_FAILED,
  OBSERVABILITY_EVENT_NAMES.EXECUTION_CANCELLED,
  OBSERVABILITY_EVENT_NAMES.EXECUTION_TIMED_OUT,
]);

const nextSequence = (values: readonly number[]): (() => number) => {
  let index = 0;
  return () => values[index++] ?? values[values.length - 1] ?? 0;
};
