# ORIVOX AI Observability Metrics Engine

Phase 4.3J.3 adds a deterministic Metrics Engine for AI observability.

The ORIVOX Metrics Engine derives deterministic, execution-scoped observability metrics from Timeline and safe Event data.

It does not execute AI, control retries, modify execution state, aggregate historical executions, diagnose anomalies, or export formatted reports.

## Purpose

The Metrics Engine produces one `MetricsSnapshot` for one AI execution. It calculates execution, stage, provider, token, safety, confidence, retry, and fallback metrics. Metrics are read-only derived data and never mutate source events, source timelines, providers, parsers, safety decisions, enrichment output, confidence formulas, or deterministic requirements.

## Event And Timeline Relationship

The Event System records safe execution lifecycle envelopes. The Timeline Engine turns those envelopes into a deterministic execution timeline. The Metrics Engine consumes a `TimelineSnapshot` and optionally the same source events when Timeline intentionally omits details.

Timeline is the primary source of truth for lifecycle, execution status, stage status, stage duration, terminal state, fallback presence, warning/error counts, and stage order.

Events are secondary source data. They are used only for safe details such as provider identity, model identity, token usage, retry lifecycle, parser recovery, finish reason, and confidence factor counts.

## Source Precedence

Timeline values win for execution duration, stage duration, stage status, fallback terminal alignment, lifecycle warnings, and ordering.

Event values are used when Timeline does not retain a field, for example provider usage and AI confidence details. Source disagreement is deterministic and reported through warnings such as `METRICS_PROVIDER_LATENCY_INCONSISTENT` and `METRICS_TOKEN_TOTAL_INCONSISTENT`. Strict policy can reject source inconsistency.

Arbitrary source selection is not allowed. A snapshot is always execution-scoped and selected events must match the Timeline execution ID.

## Metric Categories

`ExecutionMetrics` includes status, mode, start/end timestamps, duration, stage counts, warning count, error count, fallback flag, cancelled flag, timed-out flag, terminal flag, and completeness flag.

`StageMetrics` preserves Timeline stage order and includes stage ID, occurrence, status, duration when available, retry count, warning count, failure count, skipped flag, skip reason, failure code, incomplete flag, and safe metadata.

`ProviderMetrics` includes provider ID, model ID, resolution/execution flags, latency, retry count, timeout/failure flags, finish reason, request ID when safe, warning count, failure code, success flag, status, and safe metadata.

`TokenMetrics` includes input, output, cached input, cached output, reasoning, provider total, calculated total, provider-reported flag, consistency, and safe metadata. Missing token usage remains unavailable and is never converted to zero.

`SafetyMetrics` includes preflight and postflight dispositions, execution flags, safety warning count, review-required count, rejection count, highest disposition, failure code, and safe summary values.

`ConfidenceMetrics` includes AI confidence score, label, factor counts, override count, cap/floor flags, explanation availability, warning count, and safe summary values. Deterministic confidence is not merged into AI confidence metrics.

`RetryMetrics` includes provider retry count, parser recovery count, successful and failed retry counts, exhausted flag, retryable failure flag, compatibility aliases, and safe summary values. Metrics never trigger real retries.

`FallbackMetrics` includes activation state, activation count, first activation timestamp, safe reason, failed stage, degraded mode, retryable flag, completed-after-fallback flag, terminal status, warning count, and safe summary values.

## Availability Model

Every category has explicit availability: `available`, `unavailable`, `not-applicable`, `omitted`, or `invalid`.

Missing data does not become zero. Deterministic-only executions mark provider, token, confidence, retry, and fallback as `not-applicable` when AI stages are skipped. Policy-disabled categories are `omitted`. Invalid categories remain visible in validation output.

## MetricsPolicy

`MetricsPolicy` controls incomplete Timeline behavior, unknown event/stage handling, partial output, missing metrics, invalid metrics, source inconsistency, duration validation, token validation, confidence validation, event mismatch handling, limits, included categories, and output freezing.

Modes are `reject`, `warn`, and `omit` where applicable. Strict behavior rejects invalid or inconsistent inputs. Permissive behavior preserves partial snapshots with typed warnings. Critical invalid settings, such as contradictory complete/incomplete Timeline settings or invalid limits, are rejected.

## Builder Pipeline

`MetricsBuilder` normalizes input, resolves policy, selects execution-local source events, validates limits and source consistency, derives categories, assigns availability, trims warnings, sanitizes metadata, and creates an immutable `MetricsSnapshot` by default.

The builder is stateless. It does not subscribe to an EventBus, call providers, retain source events, create background timers, or keep global history.

## Service API

```ts
const metricsService = createMetricsService();

const result = metricsService.build({
  timeline,
  events,
  policy,
  metadata: { requestId: 'safe-id' },
});

const snapshot = result.metrics;
```

`buildFromEvents(events)` remains available for convenience. It first derives a Timeline using the Timeline Service, then derives metrics. `build(timeline, options)` remains supported for compatibility.

`createMetricsService({ clock, defaultPolicy, timelineService, builder })` supports lightweight dependency injection for deterministic tests and local configuration. It does not require EventBus, provider registry, or telemetry dependencies.

## Query API

```ts
const providerMetrics = getProviderMetrics(snapshot);
const slowestStage = getSlowestStageWithinExecution(snapshot);
const unavailable = getUnavailableCategories(snapshot);
```

Query helpers provide read-only access to execution, stages, stage by ID and occurrence, failed stages, skipped stages, slowest local stage, provider, token, safety, confidence, retry, fallback, warnings by category, availability checks, and unavailable categories. Queries do not recalculate conflicting values and do not require source events.

## Validation, Warnings, And Errors

`MetricsValidationResult` records validity, errors, warnings, checked categories, omitted categories, and invalid categories. Warnings are typed and deterministic. Warnings do not automatically invalidate a snapshot unless policy or invalid category state requires it.

`MetricsError` exposes stable code, safe message, optional execution ID, category, stage ID, event ID, retryable flag, safe metadata, and cause when available. Public errors must not expose raw event payloads, prompts, provider responses, credentials, authorization headers, stack traces by default, or hidden reasoning.

## Immutability And Serialization

Input Timeline snapshots, Timeline entries, spans, source event arrays, event envelopes, payloads, metadata, policy objects, provider usage summaries, safety summaries, confidence summaries, and dependency configuration are not mutated.

Output snapshots are deeply frozen by default. `freezeOutput: false` disables freezing at the snapshot boundary where supported. Snapshots are JSON-serializable and do not retain raw events, Timeline builder internals, Map, Set, BigInt, functions, symbols, Error objects, or circular structures.

## Sanitization And Security

Metrics metadata is sanitized recursively with bounded depth and key limits. Sensitive keys such as `apiKey`, `api_key`, `secret`, `password`, `accessToken`, `refreshToken`, `authorization`, `proxyAuthorization`, `cookie`, `setCookie`, `rawPrompt`, `systemPrompt`, `developerPrompt`, `responseBody`, `requestBody`, `headers`, `stack`, `unsafeContent`, `chainOfThought`, and `reasoningTrace` are removed.

Class instances, Error objects, circular references, unsafe accessors, dangerous prototype keys, non-finite numbers, functions, symbols, and unsupported objects are not serialized blindly. Safe identifiers such as request IDs may remain.

## Memory, Limits, And Concurrency

Metrics processing is execution-scoped and lightweight. Timeline stage processing is O(S), event selection/indexing is O(E), and category derivation remains O(S + E). Query helpers use simple local lookups or small deterministic scans.

Policy limits bound event count, stage count, warning count, metadata key count, and metadata depth. Source events and Timeline internals are not retained in the snapshot. Parallel builds use local state and do not share mutable accumulators.

## Usage Examples

Valid completed execution:

```ts
const result = metricsService.build({ timeline, events });
const execution = getExecutionMetrics(result.metrics);
```

Deterministic-only execution:

```ts
const snapshot = metricsService.build({ timeline: deterministicTimeline }).metrics;
const providerWasSkipped = snapshot.provider.availability === 'not-applicable';
```

Unavailable token usage:

```ts
const snapshot = metricsService.build(timeline).metrics;
if (snapshot.tokens.availability === 'unavailable') {
  // Do not treat missing tokens as zero.
}
```

Fallback execution:

```ts
const fallback = getFallbackMetrics(snapshot);
const usedFallback = fallback.activated && fallback.completedAfterFallback;
```

Strict policy failure:

```ts
metricsService.build({
  timeline,
  events,
  policy: { inconsistentSourceMode: 'reject' },
});
```

Permissive partial snapshot:

```ts
const snapshot = metricsService.build({
  timeline,
  policy: { missingMetricMode: 'warn', allowPartialMetrics: true },
}).metrics;
```

Local slowest-stage query:

```ts
const slowest = getSlowestStageWithinExecution(snapshot);
```

## Phase Status

- [x] 4.3J.1 Event System
- [x] 4.3J.2 Timeline Engine
- [x] 4.3J.3 Metrics Engine
- [x] 4.3J.4 Diagnostics Engine
- [ ] 4.3J.5 Execution Reports
- [ ] 4.3J.6 Exporters

## Known Limitations

The Metrics Engine is execution-scoped only. It does not provide historical metrics, trend analysis, percentiles, histograms, dashboards, persistence, streaming, cross-execution aggregation, or formatted exports.

Diagnostics now consume `MetricsSnapshot` as a read-only source. Future Execution Reports and Exporters may consume Metrics and Diagnostics snapshots, but they remain separate phases.
