# ORIVOX - Phase 4.3J.3

# AI Observability - Metrics Engine

# Part 3 - Testing, Compatibility, Documentation, and Hardening

## TODO 36 - Test Architecture

Design tests around the actual repository conventions.

Before adding tests:

1. Inspect existing test directories.
2. Inspect naming conventions.
3. Inspect test runner configuration.
4. Inspect fixture patterns.
5. Inspect fake clock utilities.
6. Inspect object freezing helpers.
7. Inspect event fixture builders.
8. Inspect Timeline fixture builders.
9. Inspect provider usage fixtures.
10. Inspect safety and confidence fixtures.
11. Inspect concurrency test conventions.
12. Inspect coverage requirements.

Do not introduce a second testing framework.

Do not create network-dependent tests.

Do not use real AI providers.

Do not use real API credentials.

Prefer reusable fixture builders for:

- valid `TimelineSnapshot`
- incomplete `TimelineSnapshot`
- invalid `TimelineSnapshot`
- completed execution
- failed execution
- cancelled execution
- timed-out execution
- fallback-completed execution
- deterministic-only execution
- provider events
- token usage events
- retry events
- parser recovery events
- safety events
- confidence events
- malformed observability events

All fixtures must remain immutable where practical.

## TODO 37 - Audit Tests

Add or document tests that verify repository assumptions.

Minimum audit coverage:

1. `TimelineSnapshot` public shape is understood.
2. Timeline stage status values are identified.
3. Event envelope shape is identified.
4. Provider lifecycle event names are identified.
5. Token usage payload shape is identified.
6. Retry event shape is identified.
7. Safety event shape is identified.
8. Confidence event shape is identified.
9. Fallback event shape is identified.
10. Existing metrics-like code is identified.
11. Duplicate metric logic is identified.
12. Existing safe metadata sanitization is identified.
13. Existing clock and ID abstractions are identified.
14. Public barrel export conventions are identified.
15. Compatibility risks are recorded.

Audit tests may be represented as:

- compile-time contract tests
- architecture tests
- fixture validation tests
- explicit implementation report findings

Do not create meaningless tests only to satisfy item counts.

## TODO 38 - Happy-Path Tests

Minimum happy-path tests:

1. `MetricsSnapshot` builds from a valid completed Timeline.
2. Execution metrics are derived correctly.
3. Stage metrics preserve Timeline stage order.
4. Provider metrics are derived from safe provider events.
5. Token metrics use provider-reported usage.
6. Safety metrics preserve preflight and postflight results.
7. Confidence metrics preserve AI confidence output.
8. Retry metrics count explicit retries.
9. Fallback metrics show inactive fallback.
10. Validation result is valid.
11. Snapshot status is complete.
12. Snapshot is serializable.
13. Identical input produces equivalent output.
14. Source Timeline remains unchanged.
15. Source events remain unchanged.

Example valid flow:

```text
ai.execution.started
    |
    v
ai.stage.started
    |
    v
ai.provider.started
    |
    v
ai.provider.completed
    |
    v
ai.stage.completed
    |
    v
ai.parser.completed
    |
    v
ai.safety.postflight.completed
    |
    v
ai.enrichment.completed
    |
    v
ai.confidence.completed
    |
    v
ai.execution.completed
```

The actual repository event names must be used.

## TODO 39 - Execution Metrics Tests

Add tests for:

1. completed execution
2. completed-with-warnings execution
3. failed execution
4. cancelled execution
5. timed-out execution
6. fallback-completed execution
7. deterministic-only execution
8. incomplete execution
9. invalid Timeline execution
10. zero-duration execution
11. execution without `completedAt`
12. execution with warnings
13. execution with multiple failed stages
14. execution with all AI stages skipped
15. stage totals remain internally consistent

Assertions must include:

- status
- duration
- total stage count
- completed stage count
- failed stage count
- skipped stage count
- warning count
- error count
- fallback flag
- cancelled flag
- timed-out flag
- terminal flag
- completeness flag

## TODO 40 - Stage Metrics Tests

Add tests for:

1. completed stage
2. completed-with-warnings stage
3. failed stage
4. skipped stage
5. cancelled stage
6. timed-out stage
7. incomplete stage
8. unknown stage allowed by policy
9. unknown stage rejected by policy
10. duplicate stage occurrence with explicit occurrence ID
11. repeated stage without occurrence support
12. retry event does not create duplicate stage metrics
13. parser recovery does not create duplicate parser stage
14. skipped stage has no fabricated duration
15. failed stage may preserve valid duration
16. stage ordering follows Timeline
17. input event order does not reorder stages
18. stage safe metadata is retained
19. unsafe stage metadata is removed
20. same stage ID in separate executions does not collide

## TODO 41 - Provider Metrics Tests

Add tests for:

1. provider resolved and executed successfully
2. provider resolved but not executed
3. provider execution failed
4. provider execution timed out
5. provider retry succeeded
6. provider retries exhausted
7. provider metrics unavailable
8. provider metrics not applicable
9. missing provider ID
10. missing model ID
11. safe request ID retained when allowed
12. unsafe request metadata removed
13. provider stage latency used when canonical
14. event latency used when canonical
15. conflicting latency sources generate warning
16. negative provider latency rejected
17. malformed retry count rejected
18. raw SDK error not exposed
19. raw provider response not exposed
20. authorization data not exposed
21. API key not exposed
22. provider-specific SDK types do not enter public snapshot

## TODO 42 - Token Metrics Tests

Add tests for:

1. input tokens only
2. output tokens only
3. input and output tokens
4. cached input tokens
5. cached output tokens
6. reasoning tokens
7. provider-reported total
8. calculated total
9. matching reported and calculated totals
10. conflicting reported and calculated totals
11. missing token usage
12. deterministic-only execution
13. provider execution without usage
14. zero token count
15. negative token count
16. fractional token count
17. `NaN` token count
18. infinite token count
19. numeric string token count
20. duplicate usage event
21. usage event from another execution
22. unavailable token fields remain undefined
23. unavailable does not become zero
24. token snapshot serializes safely

## TODO 43 - Safety Metrics Tests

Add tests for:

1. preflight allow
2. preflight allow-with-warning
3. preflight require-review
4. preflight reject
5. postflight allow
6. postflight allow-with-warning
7. postflight require-review
8. postflight reject
9. both safety stages completed
10. postflight absent because provider was not called
11. postflight unexpectedly absent
12. multiple warning events
13. multiple rejection events
14. review-required count remains distinct
15. rejection count is correct
16. highest disposition is derived consistently
17. unsafe content is not retained
18. raw safety input is not retained
19. safety warning count excludes unrelated Timeline warnings
20. malformed safety disposition follows policy

## TODO 44 - Confidence Metrics Tests

Add tests for:

1. valid confidence score
2. low confidence label
3. medium confidence label
4. high confidence label
5. factor count
6. positive factor count
7. negative factor count
8. override applied
9. multiple overrides
10. cap applied
11. floor applied when supported
12. explanation available
13. explanation absent
14. deterministic-only execution
15. confidence stage skipped
16. confidence stage completed but data missing
17. score below allowed range
18. score above allowed range
19. `NaN` score
20. infinite score
21. wrong confidence scale assumption is avoided
22. deterministic confidence is not merged
23. hidden reasoning is not retained
24. raw provider response is not retained

## TODO 45 - Retry And Recovery Tests

Add tests for:

1. no retries
2. one provider retry
3. multiple provider retries
4. successful provider retry
5. failed provider retry
6. retry exhausted
7. parser recovery once
8. parser recovery multiple times
9. parser recovery remains separate from provider retry
10. duplicate retry event deduplicated
11. retry attempt IDs used when available
12. retry without attempt ID handled deterministically
13. negative retry count rejected
14. malformed retry payload rejected or warned
15. retry event from another execution ignored or rejected
16. retry events do not trigger real retry logic
17. Metrics Engine never calls provider again
18. retryable failure flag is preserved
19. successful and failed retry counts remain consistent
20. total retry count remains internally consistent

## TODO 46 - Fallback Metrics Tests

Add tests for:

1. fallback not activated
2. fallback activated after provider failure
3. fallback activated after provider timeout
4. fallback activated after parser failure
5. fallback activated after postflight rejection
6. fallback activation count
7. duplicate fallback activation
8. fallback before terminal event
9. fallback after terminal event
10. fallback completed successfully
11. fallback ended in failure
12. fallback ended in review-required
13. deterministic-only without AI attempt is not fallback
14. AI-required failure is not mislabeled successful fallback
15. failed stage is preserved
16. reason code is preserved safely
17. degraded mode is preserved
18. retryable flag is preserved
19. raw fallback cause is not retained
20. fallback status aligns with Timeline terminal state

## TODO 47 - Availability Tests

Add explicit availability tests.

Cases:

1. available
2. unavailable
3. not-applicable
4. omitted
5. invalid

Validate behavior for each category:

- execution
- stages
- provider
- tokens
- safety
- confidence
- retry
- fallback

Assertions:

- missing data does not become zero
- not-applicable does not become failure
- invalid remains visible
- omitted follows policy
- query API preserves availability
- serialization preserves availability
- warnings preserve reason codes
- build status reflects partial or invalid categories

## TODO 48 - Policy Tests

Add tests for `MetricsPolicy`.

Minimum cases:

1. valid default policy
2. strict policy
3. permissive policy
4. incomplete Timeline rejected
5. incomplete Timeline accepted with warning
6. unknown stage rejected
7. unknown stage preserved
8. missing metric rejected
9. missing metric warned
10. missing metric omitted
11. invalid duration rejected
12. invalid duration warned
13. invalid token data rejected
14. invalid confidence data rejected
15. category disabled
16. output freezing disabled only when supported
17. maximum stages exceeded
18. maximum events exceeded
19. invalid maximum value
20. contradictory policy options
21. policy object remains unchanged
22. policy resolved only once per build
23. critical invalid settings are never silently repaired

## TODO 49 - Source Precedence Tests

Add tests for deterministic source precedence.

Cases:

1. Timeline duration used as canonical execution duration
2. Timeline stage status used as canonical stage status
3. Event provider identity used when Timeline does not retain it
4. Event token usage used when valid
5. Timeline and event provider latency match
6. Timeline and event provider latency conflict
7. provider-reported token total conflicts with component sum
8. fallback exists in Timeline but missing in events
9. fallback exists in events but missing in Timeline
10. safety summary conflicts with event disposition
11. confidence summary conflicts with event score
12. retry summary conflicts with retry lifecycle events
13. arbitrary source selection never occurs
14. strict mode rejects inconsistency
15. permissive mode preserves warning

## TODO 50 - Validation Tests

Add tests for `MetricsValidator`.

Minimum cases:

1. fully valid snapshot
2. execution ID mismatch
3. multiple execution IDs in event collection
4. invalid Timeline input
5. malformed policy
6. negative duration
7. negative retry count
8. fractional token count
9. invalid confidence score
10. stage total mismatch
11. failed execution marked successful
12. fallback mismatch
13. provider marked executed without provider lifecycle
14. token usage present without provider execution
15. unsafe metadata detected
16. forbidden raw prompt detected
17. forbidden raw provider response detected
18. circular serialization structure detected or prevented
19. partial snapshot validation
20. omitted categories reported
21. warnings do not automatically invalidate snapshot
22. strict errors invalidate snapshot

## TODO 51 - Query API Tests

Add tests for `MetricsQuery`.

Minimum cases:

1. `getExecutionMetrics`
2. `getStageMetrics`
3. `getStageMetricById`
4. `getStageMetricById` with occurrence
5. `getFailedStageMetrics`
6. `getSkippedStageMetrics`
7. `getSlowestStageWithinExecution`
8. tie between slowest stages
9. no duration available
10. `getProviderMetrics`
11. `getTokenMetrics`
12. `getSafetyMetrics`
13. `getConfidenceMetrics`
14. `getRetryMetrics`
15. `getFallbackMetrics`
16. `getWarningsByCategory`
17. `isMetricAvailable`
18. `getUnavailableCategories`
19. stable stage ordering
20. query result cannot mutate snapshot
21. query does not recalculate conflicting values
22. query requires no source events

## TODO 52 - Immutability Tests

Add mutation-protection tests.

Verify the Metrics Engine does not mutate:

1. input `TimelineSnapshot`
2. Timeline entries
3. `ExecutionSpan`
4. `StageSpan`
5. source event array
6. source event envelope
7. event payload
8. event metadata
9. `MetricsPolicy`
10. provider usage summary
11. safety summary
12. confidence summary
13. dependency configuration

Verify output immutability:

14. `MetricsSnapshot` cannot be modified
15. `ExecutionMetrics` cannot be modified
16. `StageMetrics` cannot be modified
17. `ProviderMetrics` cannot be modified
18. `TokenMetrics` cannot be modified
19. `SafetyMetrics` cannot be modified
20. `ConfidenceMetrics` cannot be modified
21. `RetryMetrics` cannot be modified
22. `FallbackMetrics` cannot be modified
23. warnings cannot be modified
24. validation result cannot be modified

Use strict-mode mutation assertions where supported.

## TODO 53 - Sanitization Tests

Add security-focused sanitization tests.

Input keys to test:

- `apiKey`
- `api_key`
- `secret`
- `password`
- `accessToken`
- `refreshToken`
- `authorization`
- `proxyAuthorization`
- `cookie`
- `setCookie`
- `rawPrompt`
- `systemPrompt`
- `developerPrompt`
- `responseBody`
- `requestBody`
- `headers`
- `stack`
- `unsafeContent`
- `chainOfThought`
- `reasoningTrace`

Test:

1. top-level fields
2. nested fields
3. array-contained fields
4. mixed casing
5. deeply nested input
6. oversized metadata
7. class instances
8. Error objects
9. circular references
10. symbol keys when relevant
11. getters with side effects are not invoked unsafely
12. source object remains unchanged
13. allowlisted safe identifiers remain
14. sanitized output remains serializable

Never snapshot sensitive test values into public fixtures.

Use clearly fake values.

## TODO 54 - Memory And Limit Tests

Add bounded-memory tests.

Cases:

1. maximum stage count accepted
2. stage count over limit rejected
3. maximum event count accepted
4. event count over limit rejected
5. maximum warning count enforced
6. metadata depth limit enforced
7. metadata entry limit enforced
8. optional metadata truncation warns
9. critical identity data is never truncated
10. source events are not retained in snapshot
11. Timeline internals are not duplicated in snapshot
12. builder has no static cache
13. `MetricsService` has no global history
14. no EventBus subscription is created
15. no background timer is created
16. repeated builds do not increase retained state
17. parallel builds do not share internal maps

A memory-leak benchmark is not required unless repository already has one.

Use architecture tests and object-retention design checks where practical.

## TODO 55 - Concurrency Tests

Add concurrency isolation tests.

Minimum cases:

1. two executions build concurrently
2. same stage IDs in separate executions
3. same event sequence values in separate executions
4. different policies in parallel builds
5. one build fails while another succeeds
6. one build is partial while another is complete
7. warnings remain execution-local
8. source indexes remain execution-local
9. snapshot data does not cross executions
10. shared immutable dependencies remain safe
11. no shared mutable accumulators
12. deterministic results under repeated parallel execution

Tests must remain fast and deterministic.

## TODO 56 - Serialization Tests

Verify `MetricsSnapshot` is safe to serialize.

Minimum cases:

1. `JSON.stringify` succeeds
2. serialized output contains `schemaVersion`
3. execution ID is preserved
4. category availability is preserved
5. undefined optional fields behave according to repository convention
6. no Map appears unexpectedly
7. no Set appears unexpectedly
8. no BigInt appears unexpectedly
9. no circular reference exists
10. no Error object leaks
11. no functions appear
12. no symbols appear
13. no raw events appear
14. no Timeline builder internals appear
15. no secret fields appear
16. repeated serialization is stable

Do not implement the Phase 4.3J.6 JSON Exporter.

Basic safe serialization validation is in scope.

Formatted exporting is out of scope.

## TODO 57 - Determinism Tests

Add deterministic-output tests.

Given identical normalized input and injected clock:

- output values must match
- stage order must match
- warning order must match
- validation order must match
- category ordering must match
- source selection must match

Test:

1. same input object reused
2. equivalent deep-cloned input
3. source event input shuffled
4. Timeline stage order retained
5. timestamp order conflicting with sequence order
6. unknown metadata property order
7. parallel repeated builds
8. duplicate events handled consistently
9. warning ordering remains stable
10. generated `createdAt` follows injected clock or stable source convention

Avoid brittle snapshots with environment-dependent timestamps.

## TODO 58 - Error Model Tests

Verify each relevant Metrics error exposes:

- stable code
- safe message
- `executionId` when safe
- category
- `stageId` when safe
- `eventId` when safe
- `retryable`
- safe metadata
- cause when supported

Test at least:

1. configuration error
2. invalid input
3. missing Timeline
4. invalid Timeline
5. execution ID mismatch
6. multiple executions
7. invalid policy
8. inconsistent source
9. invalid duration
10. invalid stage data
11. invalid provider data
12. invalid token usage
13. invalid safety data
14. invalid confidence data
15. invalid retry data
16. invalid fallback data
17. limit exceeded
18. validation failed
19. build failed
20. unsafe serialization

Verify errors do not expose:

- raw event payload
- prompt
- provider response
- credential
- authorization header
- stack by default
- hidden reasoning

## TODO 59 - Compatibility Tests

All previously completed phases must remain compatible.

Run and preserve tests for:

1. Phase 4.2 Requirement Domain Model
2. Requirement Classification
3. Requirement Normalization
4. Requirement Validation
5. Deterministic Confidence
6. AI Provider Foundation
7. Prompt Builder
8. Context Engine
9. Response Parser
10. Safety Layer
11. AI Enrichment Engine
12. AI Confidence Engine
13. AI Orchestrator
14. Event System
15. Timeline Engine

Compatibility assertions:

- no Event contract is broken
- no Timeline contract is broken unnecessarily
- no `AiEngine` behavior changes
- no provider interface changes
- no parser behavior changes
- no safety decision changes
- no enrichment mutation
- no confidence formula changes
- no deterministic requirement mutation
- no existing public import path breaks
- no real network call is added

## TODO 60 - Architecture Boundary Tests

Add architecture tests where repository supports them.

Verify:

1. Metrics Engine may depend on Timeline public API.
2. Metrics Engine may depend on Event public contracts.
3. Metrics Engine must not depend on provider SDK packages directly.
4. Metrics Engine must not depend on CLI.
5. Metrics Engine must not depend on Diagnostics.
6. Metrics Engine must not depend on Execution Reports.
7. Metrics Engine must not depend on Exporters.
8. Metrics Engine must not depend on Streaming.
9. Metrics Engine must not depend on Session Manager.
10. Metrics Engine must not depend on Architecture Intelligence.
11. Event System must not depend on Metrics Engine.
12. Timeline Engine must not depend on Metrics Engine.
13. `AiEngine` must not require Metrics Engine to execute.
14. Metrics Engine must not publish execution-control commands.
15. No circular dependency exists.

Preferred dependency direction:

```text
Orchestrator
    |
    v
Event System
    |
    v
Timeline Engine
    |
    v
Metrics Engine
```

Observability consumers may call Metrics Engine, but execution must remain
independent.

## TODO 61 - Service Construction Tests

Test `MetricsService` dependency injection.

Minimum cases:

1. valid dependencies construct successfully
2. missing `MetricsBuilder` fails
3. missing validator fails when required
4. injected clock is used
5. injected sanitizer is used
6. injected policy defaults are used
7. custom strict policy works
8. custom permissive policy works
9. dependency configuration remains unchanged
10. service is safe for concurrent builds
11. no hidden singleton is created
12. no direct EventBus dependency is required
13. no provider registry dependency is required
14. no external telemetry dependency is required

## TODO 62 - Partial Build Tests

When policy allows partial output, test:

1. execution metrics valid, token metrics unavailable
2. Timeline complete, provider data incomplete
3. Timeline incomplete, stage metrics partial
4. confidence invalid, other categories valid
5. safety data missing, other categories valid
6. retry data malformed, fallback metrics valid
7. one category omitted explicitly
8. multiple optional categories unavailable
9. snapshot status becomes partial
10. validation records invalid or omitted categories
11. strict mode rejects the same input
12. no invalid category corrupts valid categories
13. warnings remain deterministic
14. unavailable values do not become zero

## TODO 63 - Documentation

Add concise documentation for Phase 4.3J.3.

Suggested file:

`docs/ai-observability-metrics.md`

or repository-consistent location.

Documentation must cover:

1. purpose of Metrics Engine
2. relationship to Event System
3. relationship to Timeline Engine
4. source-of-truth rules
5. source precedence
6. supported metric categories
7. `ExecutionMetrics`
8. `StageMetrics`
9. `ProviderMetrics`
10. `TokenMetrics`
11. `SafetyMetrics`
12. `ConfidenceMetrics`
13. `RetryMetrics`
14. `FallbackMetrics`
15. metric availability model
16. `MetricsPolicy`
17. strict versus permissive behavior
18. `MetricsBuilder` pipeline
19. `MetricsService` API
20. `MetricsQuery` API
21. validation model
22. warning model
23. error model
24. immutability guarantees
25. sanitization guarantees
26. memory and limit behavior
27. concurrency behavior
28. serialization safety
29. known limitations
30. future Diagnostics consumer
31. future Execution Reports consumer
32. future Exporters consumer

State explicitly:

> The ORIVOX Metrics Engine derives deterministic, execution-scoped
> observability metrics from Timeline and safe Event data.
>
> It does not execute AI, control retries, modify execution state, aggregate
> historical executions, diagnose anomalies, or export formatted reports.

## TODO 64 - Usage Examples

Add concise examples using actual repository APIs.

Example concept:

```ts
const result = metricsService.build({
  timeline,
  events,
  policy,
});

if (!result.ok) {
  handleMetricsError(result.error);
}

const snapshot = result.value;
const providerMetrics = metricsQuery.getProviderMetrics(snapshot);
```

Examples should demonstrate:

1. valid completed execution
2. deterministic-only execution
3. unavailable token usage
4. fallback execution
5. strict policy failure
6. permissive partial snapshot
7. local slowest-stage query

Do not add:

- Diagnostics examples
- cross-execution aggregation
- Prometheus examples
- OpenTelemetry examples
- report exporting examples
- dashboard examples

## TODO 65 - Changelog And Roadmap Update

Update repository documentation only where conventions require it.

Possible updates:

- roadmap checklist
- phase implementation status
- architecture index
- module index
- changelog
- public API documentation

Current status after Phase 4.3J.4 completion:

```text
[x] 4.3J.1 Event System
[x] 4.3J.2 Timeline Engine
[x] 4.3J.3 Metrics Engine
[x] 4.3J.4 Diagnostics Engine
[ ] 4.3J.5 Execution Reports
[ ] 4.3J.6 Exporters
```

Do not mark 4.3J complete yet.

Do not mark Diagnostics complete.

Do not claim implementation success before quality gates pass.

## TODO 66 - Dependency Review

Prefer no new dependencies.

Before adding any package:

1. prove existing repository utilities are insufficient
2. verify maintenance status
3. verify license compatibility
4. verify TypeScript compatibility
5. verify bundle impact
6. verify security posture
7. verify the dependency does not add telemetry
8. verify the dependency is not provider-specific
9. document exact justification

Do not add dependencies for:

- basic arithmetic
- object freezing
- array grouping
- duration calculation
- simple validation
- query helpers
- basic sanitization
- JSON serialization

Implement small internal utilities when appropriate and safe.

## TODO 67 - Code Quality Hardening

Review implementation for:

- duplicate metric calculations
- overly large classes
- hidden mutable state
- deeply nested conditionals
- ambiguous naming
- unsafe type assertions
- any usage
- unchecked unknown
- accidental SDK type leakage
- excessive cloning
- unnecessary abstraction
- circular imports
- barrel export cycles
- dead code
- unused policy options
- unreachable branches
- swallowed errors
- generic catch-all errors
- unstable warning ordering
- inconsistent availability semantics
- inconsistent status naming

Refactor only within Phase 4.3J.3 scope.

Do not redesign completed modules unnecessarily.

## TODO 68 - Security Review

Perform a focused security review.

Verify:

1. no credentials are retained
2. no authorization headers are retained
3. no raw prompts are retained
4. no raw provider responses are retained
5. no unsafe parsed content is retained
6. no hidden reasoning is retained
7. Error stack is not exposed publicly
8. event payloads are not copied wholesale
9. metadata is allowlisted or sanitized
10. serialization is safe
11. prototype pollution risks are addressed
12. untrusted getters are not executed blindly
13. object depth is bounded
14. object size is bounded
15. unknown class instances are not serialized blindly
16. error causes are sanitized
17. public warnings remain safe
18. query API cannot expose internal source objects

Document findings in the final report.

## TODO 69 - Performance Review

Metrics processing is execution-scoped and should remain lightweight.

Review:

- algorithmic complexity
- repeated event scanning
- repeated Timeline scanning
- unnecessary sorting
- unnecessary deep cloning
- duplicate sanitization
- duplicate validation
- large temporary maps
- large intermediate arrays
- source retention
- warning accumulation

Preferred complexity:

- Timeline stage processing: `O(S)`
- Event indexing: `O(E)`
- Metric category calculation: `O(S + E)`
- Query lookup:
  - `O(1)` where safe indexes exist
  - otherwise small deterministic `O(S)`

Do not build complex optimization infrastructure.

Do not add cache layers.

Do not add benchmark tooling unless repository already supports it.

## TODO 70 - Final Local Review Before Quality Gates

Before running final commands, manually verify:

1. All public types are intentional.
2. Internal mutable builders are not exported.
3. Timeline remains the primary lifecycle source.
4. Event data is used only where necessary.
5. Availability semantics are consistent.
6. Zero is not used for unavailable values.
7. Deterministic confidence is not merged with AI confidence.
8. Provider SDK types do not leak.
9. Source events are not retained.
10. Snapshot is serializable.
11. Snapshot is immutable.
12. Warnings are stable and typed.
13. Errors are stable and typed.
14. Policies are validated.
15. Limits are enforced.
16. Parallel builds remain isolated.
17. No Diagnostics behavior exists.
18. No cross-execution aggregation exists.
19. No formatted exporter exists.
20. No execution behavior is modified.

## Part 3 Completion Checkpoint

Part 3 specification is complete when it covers:

- test architecture
- audit verification
- happy path
- execution metrics tests
- stage metrics tests
- provider metrics tests
- token metrics tests
- safety metrics tests
- confidence metrics tests
- retry metrics tests
- fallback metrics tests
- availability tests
- policy tests
- source precedence tests
- validator tests
- query tests
- immutability tests
- sanitization tests
- memory and limit tests
- concurrency tests
- serialization tests
- determinism tests
- error model tests
- compatibility tests
- architecture boundary tests
- dependency injection tests
- partial build tests
- documentation
- usage examples
- roadmap updates
- dependency review
- code quality hardening
- security review
- performance review
- final local review

Do not begin Phase 4.3J.4.

Continue only with Part 4 of Phase 4.3J.3, which must contain:

- final quality gates
- Definition of Done
- stop conditions
- final implementation report format
- final Phase 4.3J.3 completion confirmation
