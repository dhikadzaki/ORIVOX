# ORIVOX AI Observability Timeline Engine

Phase 4.3J.2 adds a deterministic Timeline Engine for AI observability. It derives execution history from Phase 4.3J.1 observability events. It does not control AI execution and does not aggregate cross-execution performance metrics.

## Purpose

The Timeline Engine converts ordered observability events into an immutable `TimelineSnapshot` for one execution. It answers when execution started and finished, which stages ran or skipped, which stage failed, whether fallback activated, whether execution was cancelled or timed out, and whether lifecycle events are incomplete or inconsistent.

## Event Relationship

Timeline data is derived from `ObservabilityEvent` snapshots. The engine uses `executionId` for isolation and `sequence` for canonical ordering. Timestamps are used only to calculate durations.

## Core API

```ts
const service = createTimelineService();
const timeline = service.buildForExecution(executionId, events).timeline;
```

`buildFromCollection(collector.getExecution(executionId))` integrates with `EventCollector` without modifying collector storage.

## Spans

`ExecutionSpan` starts at `ai.execution.started` and ends at exactly one terminal event: completed, completed-with-warnings, failed, cancelled, or timed-out. Missing or duplicate terminal events are represented with warnings and invalid or incomplete status.

`StageSpan` correlates `ai.stage.started`, `ai.stage.completed`, `ai.stage.skipped`, and `ai.stage.failed`. Skipped stages may exist without a start event. Started stages without an end event remain incomplete.

## Validation

The engine reports duplicate sequences, sequence gaps, timestamp issues, negative duration, missing starts, missing ends, duplicate terminal events, events after terminal state, unknown stages, and canonical stage-order violations. Policy modes can reject, warn, or ignore selected conditions.

## Fallback

`ai.execution.fallback_activated` is represented as fallback metadata but is not terminal. A fallback timeline can show provider failure, fallback activation, skipped downstream stages, and degraded completion.

## Query Helpers

Helpers support local timeline inspection: lookup entries by event ID, name, category, sequence range, terminal entry, fallback entry, failed stages, skipped stages, and longest stage within a single execution.

## Boundaries

The Timeline Engine does not implement Metrics, Diagnostics, exporters, OpenTelemetry, Prometheus, persistence, streaming, sessions, CLI visualization, RAG, agents, tools, or MCP. Duration data is per execution only and is not aggregated across executions.

## Safety

Timeline entries keep safe summaries and metadata only. Raw prompts, provider responses, raw payloads, credentials, authorization headers, SDK objects, and error stacks are not retained.
