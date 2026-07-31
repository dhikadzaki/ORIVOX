# ORIVOX AI Observability Events

Phase 4.3J.1 adds the internal Event System used by future AI observability components. The Event System records AI execution lifecycle information. It does not control pipeline behavior and does not replace the existing execution report.

## Purpose

Events provide compact, sanitized lifecycle facts from `AiEngine` and pipeline stages. Future Timeline, Metrics, Diagnostics, and Reports can subscribe to these events without coupling to pipeline internals.

## Event Envelope

Every event has a stable envelope:

```ts
interface ObservabilityEvent<TPayload> {
  id: string;
  name: ObservabilityEventName;
  version: '1.0';
  category: ObservabilityEventCategory;
  executionId: string;
  sequence: number;
  timestamp: string;
  source: string;
  severity: EventSeverity;
  payload: Readonly<TPayload>;
  metadata: EventMetadata;
}
```

Sequences start at `0` per execution and increment once per event. Ordering is based on sequence, not wall-clock timestamps.

## Event Names

Event names are centralized in `OBSERVABILITY_EVENT_NAMES`. They cover execution lifecycle, stage lifecycle, provider, parser, safety, enrichment, confidence, fallback, and internal observability system events.

## Versioning

The initial event schema version is `1.0`. The current implementation validates this version and rejects unsupported versions. Future payload changes should add migration notes before introducing a new version.

## Execution Scope

Each AI execution gets an `ExecutionEventScope`. The scope owns the execution ID and its monotonic sequence counter. There is no global sequence state, so concurrent executions remain isolated.

## Event Bus

`EventBus` is a lightweight internal abstraction with `publish`, `subscribe`, and `createExecutionScope`. It has no external telemetry dependency.

`InMemoryEventBus` preserves subscription order, awaits async subscribers, applies deterministic filters, and captures subscriber failures according to policy.

`NoopEventBus` accepts publications with minimal overhead and retains nothing. `AiEngine` uses Noop behavior by default when no event bus is supplied.

## Subscribers

Subscribers are typed handlers with optional filters by event name, category, execution ID, severity, and source. Filters are deterministic and intentionally simple.

Subscriber failures are isolated by default with `collect-and-continue`; they appear in `EventPublishResult` and do not fail AI execution.

## Event Collector

`EventCollector` is an in-memory subscriber that groups events by execution ID, preserves event order, returns immutable snapshots, supports lookup by event name, and provides cleanup APIs.

Retention is bounded by `maxEventsPerExecution` and `maxExecutionCollections`. Policies support `drop-oldest`, `reject-new`, and `no-retention`.

## Sanitization And Validation

Payloads and metadata are recursively sanitized before publication. Sensitive keys such as `apiKey`, `token`, `authorization`, `password`, `secret`, `credential`, `cookie`, `session`, `privateKey`, and `clientSecret` are replaced with `[REDACTED]`.

Validation rejects unknown event names, unsupported versions, empty execution IDs, invalid sequences, non-canonical timestamps, invalid severities/categories, prohibited keys, non-finite numbers, oversized payloads, excessive nesting, large arrays, and unsupported values.

Raw prompts, raw provider payloads, credentials, authorization headers, and raw SDK objects are not published.

## AiEngine Integration

`AiEngine` creates one event scope per execution and emits:

- `ai.execution.started`
- `ai.stage.started`, `ai.stage.completed`, `ai.stage.skipped`, or `ai.stage.failed`
- provider, parser, safety, enrichment, and confidence lifecycle events
- `ai.execution.fallback_activated` when deterministic fallback activates
- exactly one terminal execution event

Allowed terminal events are `ai.execution.completed`, `ai.execution.completed_with_warnings`, `ai.execution.failed`, `ai.execution.cancelled`, and `ai.execution.timed_out`.

## Known Limitations

This phase does not implement Timeline, Metrics, Diagnostics, Execution Reports, exporters, external telemetry, persistence, streaming, sessions, RAG, tools, agents, MCP, or CLI visualization.
