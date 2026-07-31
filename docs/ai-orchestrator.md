# ORIVOX AI Orchestrator

Phase 4.3I adds `AiEngine`, the single application-facing entry point for the completed AI layer modules. The orchestrator coordinates existing modules; it does not replace their responsibilities or duplicate provider, parser, safety, enrichment, or confidence logic.

## Public API

```ts
const result = await aiEngine.execute({
  requirements,
  templateId: 'requirements-enrichment',
  providerId: 'openai',
  signal,
});
```

`requirements` is the validated deterministic `PipelineResult`. Deterministic data remains the source of truth and is preserved in every execution result.

## Pipeline Order

The canonical order is fixed:

```text
validate-input
build-context
build-prompt
preflight-safety
resolve-provider
execute-provider
parse-response
postflight-safety
calculate-confidence
finalize-result
```

State transitions are validated. Provider execution cannot start before preflight safety passes, parsing cannot start without a provider response, postflight cannot start without successful parsing, enrichment cannot start after postflight rejection, and finalization runs once.

## Execution Modes

`deterministic-only` skips AI-only stages and returns deterministic data with no fake AI output.

`ai-enabled` attempts the full AI pipeline. Recoverable AI failures activate deterministic fallback and are reported explicitly.

`ai-required` attempts the full AI pipeline but does not silently downgrade provider, parser, safety, enrichment, or confidence failures into success. Deterministic data is still preserved in the result.

## Dependency Injection

`AiEngine` receives all dependencies explicitly: context builder, prompt builder, provider registry, parser, safety engine, enrichment engine, confidence engine, optional default config, optional clock, and optional ID generator. The orchestrator does not instantiate SDK clients and does not read credentials.

`createDefaultAiEngine` wires the built-in AI module factories and a Noop-only provider registry for deterministic fallback usage. Real providers should be supplied through the existing provider registry or compatibility adapter.

## Safety And Parsing

Preflight safety always runs before provider execution. `reject` stops provider execution. `require-review` stops by default unless policy explicitly allows continuation.

Response parsing always runs before postflight safety. Malformed structured output does not proceed to enrichment.

Postflight rejection prevents active AI enrichment. Conflicting or unsafe AI content remains audit-only through fallback behavior.

## Fallback Policy

Fallback preserves deterministic requirements and produces no fabricated suggestions. It can activate when AI is disabled, Noop is selected, a provider is unavailable, execution times out, parsing fails, postflight safety rejects output, enrichment fails, or confidence fails under fallback-permitted policy.

Fallback is reported as `deterministic-fallback`, not as full AI success.

## Cancellation And Timeout

`AbortSignal` is propagated to provider execution and checked before every stage. Already-aborted executions return `cancelled`. Cancellation is not treated as a retryable provider failure.

Execution-level timeout is enforced separately from provider retry policy. Timeout returns `timed-out` or deterministic fallback according to execution mode and policy. Timers and abort listeners are cleared after execution.

## Execution Result And Report

`AiExecutionResult` contains execution ID, final status, mode, deterministic requirements, optional enriched result, optional confidence report, warnings, issues, and an audit-safe report.

Reports include step results, timing, provider ID, model, template ID/version, fallback state, parser summary, safety summary, enrichment summary, confidence summary, and deterministic preservation status.

Reports intentionally exclude raw provider payloads, hidden prompts, API keys, authorization headers, and raw SDK objects.

## Known Limitations

The orchestrator does not implement observability, streaming, sessions, embeddings, RAG, tool calling, MCP, agents, CLI redesign, architecture intelligence, blueprint generation, or software generation. Those remain deferred to later phases.
