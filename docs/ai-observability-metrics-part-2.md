# ORIVOX - Phase 4.3J.3

# AI Observability - Metrics Engine

# Part 2 - Validation, Policy, Snapshot, Query, Integration

## TODO 11 - Metrics Input Model

Define the canonical input accepted by the Metrics Engine.

Preferred input:

- one immutable `TimelineSnapshot`
- optional immutable observability event collection
- optional `MetricsPolicy`
- optional safe build metadata

Suggested contract:

`MetricsBuildInput`

Fields:

- `timeline`
- `events?`
- `policy?`
- `metadata?`

Requirements:

- timeline is mandatory
- events are optional unless a metric requires them
- one input represents exactly one execution
- execution IDs must match across all supplied inputs
- mixed execution data must be rejected
- malformed input must fail before metric calculation
- source data must remain unchanged
- input metadata must be sanitized
- provider secrets must never be accepted
- raw prompts must never be accepted
- raw provider responses must never be accepted

The Metrics Engine should prefer Timeline-derived data.

Use Events only for data that Timeline intentionally does not retain, such as
safe provider usage summaries or retry lifecycle details.

## TODO 12 - Metrics Policy

Implement or stabilize `MetricsPolicy`.

Suggested fields:

- `requireCompleteTimeline`
- `allowIncompleteTimeline`
- `allowUnknownStages`
- `allowUnknownEvents`
- `missingMetricMode`
- `invalidMetricMode`
- `inconsistentSourceMode`
- `durationValidationMode`
- `tokenValidationMode`
- `confidenceValidationMode`
- `maximumStages`
- `maximumEvents`
- `includeStageMetrics`
- `includeProviderMetrics`
- `includeTokenMetrics`
- `includeSafetyMetrics`
- `includeConfidenceMetrics`
- `includeRetryMetrics`
- `includeFallbackMetrics`
- `freezeOutput`

Suggested handling modes:

- `reject`
- `warn`
- `omit`

Requirements:

- policy values must be validated
- invalid combinations must fail clearly
- no negative limits
- no zero maximum unless explicitly supported
- strict mode must reject invalid source relationships
- permissive mode may warn or omit only when policy permits
- defaults must be deterministic
- policy must not mutate during execution
- policy resolution must happen once per build
- critical invalid data must never be silently corrected

Examples of invalid policy combinations:

- `requireCompleteTimeline = true` and `allowIncompleteTimeline = true`
- `maximumStages < 1`
- `includeProviderMetrics = true` while provider metrics source is explicitly forbidden
- `invalidMetricMode = ignore` if repository conventions do not permit silent omission

## TODO 13 - Metric Availability Model

Not every metric exists for every execution.

Implement an explicit availability model.

Suggested statuses:

- `available`
- `unavailable`
- `not-applicable`
- `omitted`
- `invalid`

Examples:

Deterministic-only execution:

- provider metrics = `not-applicable`
- token metrics = `not-applicable`
- confidence metrics = `not-applicable`

Provider used but usage absent:

- provider metrics = `available`
- token metrics = `unavailable`

Confidence stage skipped by policy:

- confidence metrics = `omitted` or `not-applicable`, according to actual reason

Malformed token usage:

- token metrics = `invalid` or build failure, according to `MetricsPolicy`

Requirements:

- do not represent unavailable data as zero
- do not represent not-applicable data as failure
- preserve a safe reason code
- keep availability explicit in public snapshots
- query APIs must preserve availability semantics
- serialization must preserve availability values

## TODO 14 - Source Precedence

Define deterministic source precedence.

Recommended precedence:

1. `TimelineSnapshot` for:
   - execution status
   - execution duration
   - stage status
   - stage duration
   - fallback presence
   - lifecycle warnings
   - execution ordering
2. Safe event summaries for:
   - provider identity
   - model identity
   - token usage
   - retry lifecycle
   - parser recovery
   - finish reason
   - component-specific outcomes not retained by Timeline
3. Existing safe summaries embedded in Timeline, when they are canonical and already validated

Do not calculate the same metric independently from multiple sources without a
reconciliation rule.

When sources disagree:

- detect inconsistency
- apply `MetricsPolicy`
- preserve a warning or error
- do not silently choose arbitrary data

Suggested warning code:

`METRICS_SOURCE_INCONSISTENT`

## TODO 15 - Execution Metrics Calculation

Implement deterministic execution metrics calculation.

Derive from `TimelineSnapshot`:

- `executionId`
- `executionStatus`
- `executionMode` when safely available
- `startedAt`
- `completedAt`
- `durationMs`
- `totalStages`
- `completedStages`
- `completedWithWarningsStages`
- `failedStages`
- `skippedStages`
- `cancelledStages`
- `timedOutStages`
- `incompleteStages`
- `warningCount`
- `errorCount`
- `fallbackActivated`
- `cancelled`
- `timedOut`
- `terminal`
- `complete`

Rules:

- totalStages must equal the number of normalized stage metrics
- stage category counts must be internally consistent
- duration must match validated `ExecutionSpan` duration
- failed execution must not be reported as successful
- cancelled and timedOut must be mutually consistent with terminal status
- fallbackActivated does not automatically mean execution failed
- incomplete Timeline must remain visible
- no metric may repair invalid Timeline lifecycle state
- no current clock usage
- no historical inference

## TODO 16 - Stage Metrics Calculation

Build one `StageMetrics` record per Timeline stage occurrence.

Support repeated stage occurrences only if Timeline explicitly supports an
occurrence identifier.

Suggested fields:

- `stageId`
- `stageName`
- `occurrence`
- `canonicalOrder`
- `status`
- `availability`
- `startedAt?`
- `completedAt?`
- `durationMs?`
- `retryCount`
- `warningCount`
- `failureCount`
- `skipped`
- `skipReason?`
- `failureCode?`
- `incomplete`
- safe metadata

Rules:

- retry events must not create duplicate `StageMetrics` entries
- repeated stage execution must use occurrence identity
- skipped stages must not receive fabricated duration
- incomplete stages must remain visible
- failed stages may have valid duration if start and end exist
- negative duration is invalid
- unknown stages may be retained according to policy
- stage ordering must follow Timeline ordering
- stage metrics must not contain raw event payloads

## TODO 17 - Provider Metrics Calculation

Derive provider metrics only when provider execution occurred.

Suggested fields:

- `availability`
- `providerId?`
- `modelId?`
- `resolved`
- `executed`
- `success`
- `latencyMs?`
- `retryCount`
- `timedOut`
- `failed`
- `finishReason?`
- `requestId?`
- `warningCount`
- `failureCode?`
- safe metadata

Rules:

- provider ID must come from sanitized source data
- model ID must be sanitized
- latency may use provider-stage duration when canonical
- provider event latency may be used only if contract defines it
- conflicting latency sources must trigger inconsistency handling
- retry count must never be negative
- timeout must align with provider lifecycle
- provider not called means not-applicable
- missing provider details after execution means unavailable
- provider failure must not expose raw SDK errors
- request ID may be included only if explicitly safe
- never retain headers, endpoints with secrets, credentials, or raw payloads

## TODO 18 - Token Metrics Calculation

Implement explicit token usage handling.

Suggested fields:

- `availability`
- `inputTokens?`
- `outputTokens?`
- `cachedInputTokens?`
- `cachedOutputTokens?`
- `reasoningTokens?`
- `totalTokens?`
- `providerReported`
- `calculatedTotal`
- `consistency`
- safe metadata

Rules:

- all token counts must be finite integers
- all token counts must be greater than or equal to zero
- unavailable fields remain undefined
- do not coerce missing values to zero
- calculate total only when allowed and meaningful
- provider-reported total has explicit precedence
- if provider total conflicts with component sum:
  - preserve provider total
  - calculate component sum separately
  - add inconsistency warning
- reasoning tokens remain optional
- cached tokens remain optional
- deterministic-only execution is not-applicable
- provider execution without usage is unavailable
- malformed token values must follow policy
- no cross-execution token aggregation

## TODO 19 - Safety Metrics Calculation

Derive safe execution-level safety metrics.

Suggested fields:

- `availability`
- `preflightStatus?`
- `postflightStatus?`
- `preflightExecuted`
- `postflightExecuted`
- `warningCount`
- `reviewRequiredCount`
- `rejectionCount`
- `rejected`
- `highestDisposition?`
- `failureCode?`
- safe summaries

Potential dispositions:

- `allow`
- `allow-with-warning`
- `require-review`
- `reject`

Rules:

- use existing Safety contracts
- do not reinterpret Safety decisions
- preflight and postflight remain distinct
- rejection count must reflect actual rejection events or summaries
- warning count must not include unrelated Timeline warnings
- review-required is not the same as rejection
- missing postflight may be valid if provider was never executed
- raw safety input and unsafe content must never be retained
- no policy override is performed by Metrics Engine

## TODO 20 - Confidence Metrics Calculation

Derive confidence metrics from the existing AI Confidence output.

Suggested fields:

- `availability`
- `score?`
- `label?`
- `factorCount`
- `positiveFactorCount?`
- `negativeFactorCount?`
- `overrideCount`
- `capApplied`
- `floorApplied?`
- `explanationAvailable`
- `warningCount`
- safe summary

Rules:

- confidence is AI confidence only
- deterministic confidence must remain separate
- do not merge confidence systems
- score range must follow repository contract
- do not assume 0-1 unless repository confirms it
- invalid score must follow policy
- missing confidence for deterministic-only execution is not-applicable
- missing confidence after a completed AI confidence stage is unavailable or invalid
- factor details must be summarized safely
- no hidden reasoning or chain-of-thought may be retained
- no raw provider output may enter confidence metrics

## TODO 21 - Retry And Recovery Metrics

Implement `RetryMetrics` without implementing retry behavior.

Suggested fields:

- `availability`
- `totalRetryCount`
- `providerRetryCount`
- `parserRecoveryCount`
- `safetyRetryCount?`
- `enrichmentRetryCount?`
- `successfulRetryCount`
- `failedRetryCount`
- `retryExhausted`
- `retryableFailureObserved`
- safe summary

Rules:

- derive only from explicit events or canonical summaries
- do not infer retries from repeated timestamps
- provider retry and parser recovery remain separate
- parser recovery is not necessarily provider retry
- retry count must be finite and non-negative
- duplicate retry events must not be double-counted
- correlation IDs or retry attempt IDs should be used when available
- no retry action may be triggered
- no provider call may be repeated by Metrics Engine
- no global retry rate calculation

## TODO 22 - Fallback Metrics Calculation

Implement `FallbackMetrics`.

Suggested fields:

- `availability`
- `activated`
- `activationCount`
- `firstActivatedAt?`
- `reasonCode?`
- `failedStage?`
- `degradedMode?`
- `retryable?`
- `completedAfterFallback`
- `terminalStatus?`
- `warningCount`
- safe summary

Rules:

- fallback must come from Timeline or explicit fallback event
- activationCount should normally be one
- duplicate activation must be visible
- fallback after terminal state is invalid
- fallback does not imply successful completion
- fallback completion must align with execution terminal status
- unsafe AI output must not be represented as reused
- do not expose raw fallback causes
- deterministic-only execution without attempted AI is not fallback
- AI-enabled degradation may be fallback
- AI-required execution must not be mislabeled as successful fallback

## TODO 23 - Metrics Validator

Implement `MetricsValidator`.

Validation responsibilities:

- validate build input
- validate execution ID consistency
- validate Timeline compatibility
- validate policy
- validate each metric category
- validate availability states
- validate non-negative numeric fields
- validate integer token and retry counts
- validate confidence range
- validate stage totals
- validate execution status consistency
- validate provider execution consistency
- validate fallback consistency
- validate terminal-state consistency
- validate serializability
- detect unsafe metadata
- detect forbidden raw content

Validation must return a structured result.

Suggested fields:

- `valid`
- `errors`
- `warnings`
- `checkedCategories`
- `omittedCategories`
- `invalidCategories`

Do not throw for every warning.

Use repository-standard result/error conventions.

## TODO 24 - Metric Warnings

Implement typed metric warnings.

Suggested warning codes:

- `METRICS_TIMELINE_INCOMPLETE`
- `METRICS_SOURCE_INCONSISTENT`
- `METRICS_DURATION_UNAVAILABLE`
- `METRICS_DURATION_INVALID`
- `METRICS_STAGE_UNKNOWN`
- `METRICS_STAGE_INCOMPLETE`
- `METRICS_STAGE_COUNT_INCONSISTENT`
- `METRICS_PROVIDER_UNAVAILABLE`
- `METRICS_PROVIDER_DATA_INCOMPLETE`
- `METRICS_PROVIDER_LATENCY_INCONSISTENT`
- `METRICS_TOKEN_USAGE_UNAVAILABLE`
- `METRICS_TOKEN_TOTAL_INCONSISTENT`
- `METRICS_TOKEN_VALUE_INVALID`
- `METRICS_SAFETY_DATA_INCOMPLETE`
- `METRICS_CONFIDENCE_UNAVAILABLE`
- `METRICS_CONFIDENCE_INVALID`
- `METRICS_RETRY_DATA_INCOMPLETE`
- `METRICS_RETRY_DUPLICATE`
- `METRICS_FALLBACK_INCONSISTENT`
- `METRICS_UNKNOWN_EVENT`
- `METRICS_LIMIT_REACHED`
- `METRICS_CATEGORY_OMITTED`

Warnings should expose only:

- `code`
- `message`
- `executionId`
- `category`
- `stageId` when relevant
- `eventId` when safe
- safe metadata

Never include full source payloads.

## TODO 25 - Metric Error Model

Implement typed Metrics Engine errors.

Suggested codes:

- `METRICS_CONFIGURATION_ERROR`
- `METRICS_INPUT_INVALID`
- `METRICS_TIMELINE_REQUIRED`
- `METRICS_TIMELINE_INVALID`
- `METRICS_EXECUTION_ID_MISMATCH`
- `METRICS_MULTIPLE_EXECUTIONS_PROVIDED`
- `METRICS_POLICY_INVALID`
- `METRICS_SOURCE_INCONSISTENT`
- `METRICS_DURATION_INVALID`
- `METRICS_STAGE_INVALID`
- `METRICS_PROVIDER_DATA_INVALID`
- `METRICS_TOKEN_USAGE_INVALID`
- `METRICS_SAFETY_DATA_INVALID`
- `METRICS_CONFIDENCE_DATA_INVALID`
- `METRICS_RETRY_DATA_INVALID`
- `METRICS_FALLBACK_DATA_INVALID`
- `METRICS_LIMIT_EXCEEDED`
- `METRICS_VALIDATION_FAILED`
- `METRICS_BUILD_FAILED`
- `METRICS_SERIALIZATION_UNSAFE`

Errors should expose:

- `code`
- `message`
- `executionId` when safe
- `category`
- `stageId` when safe
- `eventId` when safe
- `retryable`
- safe metadata
- cause when supported

Errors must never expose:

- raw prompts
- raw provider responses
- credentials
- authorization headers
- unsafe parsed output
- full event payloads
- hidden reasoning

## TODO 26 - Metrics Snapshot

Implement immutable `MetricsSnapshot`.

Suggested structure:

- `schemaVersion`
- `executionId`
- `status`
- `availability`
- `execution`
- `stages`
- `provider`
- `tokens`
- `safety`
- `confidence`
- `retry`
- `fallback`
- `warnings`
- `validation`
- `createdAt`
- `sourceSummary`
- `metadata`

Requirements:

- exactly one execution
- stable stage ordering
- readonly public contracts
- safe to serialize
- no circular references
- no Map or Set unless repository serialization supports them
- no raw source events
- no raw Timeline internal state
- no raw provider data
- no mutable arrays
- no hidden global references
- deterministic output for identical input
- createdAt must use repository conventions
- if createdAt would break deterministic tests, inject a clock or derive from stable source data

Snapshot status may include:

- `complete`
- `complete-with-warnings`
- `partial`
- `invalid`

Do not reuse AI execution status as `MetricsSnapshot` build status unless types
clearly distinguish them.

## TODO 27 - Metrics Builder Pipeline

Implement one canonical `MetricsBuilder` pipeline.

Recommended order:

1. input validation
2. policy resolution
3. execution ID verification
4. source normalization
5. execution metrics
6. stage metrics
7. provider metrics
8. token metrics
9. safety metrics
10. confidence metrics
11. retry metrics
12. fallback metrics
13. cross-category consistency validation
14. warning composition
15. immutable snapshot creation
16. final validation

Requirements:

- pipeline order must be explicit
- builder must remain stateless
- one build must finalize once
- category omission must follow policy
- category failure must not corrupt other completed categories
- strict policy may fail entire build
- permissive policy may produce partial snapshot
- no hidden retries
- no asynchronous provider calls
- no EventBus publication
- no execution control

## TODO 28 - Metrics Service

Implement `MetricsService` as the public application-facing facade.

Possible API:

```ts
const result = metricsService.build({
  timeline,
  events,
  policy,
});
```

Optional convenience API:

```ts
const result = metricsService.buildForExecution(
  executionId,
  collector,
  timelineService
);
```

Only add convenience integration if repository architecture supports it.

Responsibilities:

- validate dependencies
- accept immutable inputs
- delegate to `MetricsBuilder`
- expose stable result
- support dependency injection
- preserve typed errors
- remain safe for concurrent use

`MetricsService` must not:

- store historical snapshots globally
- subscribe permanently to EventBus
- execute AI
- rebuild Timeline implicitly when not requested
- call remote services
- persist metrics
- aggregate executions

## TODO 29 - Query API

Implement lightweight, read-only `MetricsQuery` helpers.

Suggested operations:

- `getExecutionMetrics`
- `getStageMetrics`
- `getStageMetricById`
- `getFailedStageMetrics`
- `getSkippedStageMetrics`
- `getSlowestStageWithinExecution`
- `getProviderMetrics`
- `getTokenMetrics`
- `getSafetyMetrics`
- `getConfidenceMetrics`
- `getRetryMetrics`
- `getFallbackMetrics`
- `getWarningsByCategory`
- `isMetricAvailable`
- `getUnavailableCategories`

Important:

`getSlowestStageWithinExecution` is a local query only.

It is not:

- global analytics
- trend analysis
- percentile calculation
- anomaly detection
- diagnostics

Requirements:

- never mutate snapshot
- stable return ordering
- undefined or typed absence for missing optional metric
- preserve availability semantics
- no recalculation that conflicts with snapshot
- no hidden caches
- no source event access required

## TODO 30 - Timeline And Event Integration

Integrate cleanly with Phase 4.3J.1 and Phase 4.3J.2.

Timeline integration:

- accept `TimelineSnapshot`
- rely on Timeline ordering
- rely on validated execution and stage spans
- do not recalculate lifecycle from scratch
- do not mutate Timeline
- do not change Timeline public contracts unnecessarily

Event integration:

- accept immutable event snapshots
- filter by execution ID
- use exact event contracts
- use sequence for deterministic processing
- use safe payload summaries only
- preserve unknown valid events according to policy
- do not require direct EventBus access
- do not modify EventCollector storage
- do not retain full event arrays in `MetricsSnapshot`

Preferred dependency direction:

```text
Event System
    |
    v
Timeline Engine
    |
    v
Metrics Engine
```

The Metrics Engine may read both Timeline and Events, but Timeline remains the
primary lifecycle source.

## TODO 31 - Source Sanitization

Implement or reuse source sanitization.

Remove or reject:

- `apiKey`
- `token`
- `secret`
- `password`
- `authorization`
- `cookie`
- `set-cookie`
- `rawPrompt`
- `prompt`
- `systemPrompt`
- `rawResponse`
- `responseBody`
- `requestBody`
- `headers`
- `stack`
- `unsafeContent`
- `chainOfThought`
- `reasoningTrace`

Use repository sanitizer if available.

Requirements:

- sanitize recursively where needed
- enforce depth and size limits
- do not serialize unknown class instances blindly
- only copy allowlisted metadata
- preserve useful safe identifiers
- add explicit sanitization tests
- sanitization must not mutate source objects

## TODO 32 - Limits And Memory Safety

Metrics Engine must remain bounded.

Requirements:

- maximum Timeline stages
- maximum event count
- maximum warnings
- maximum safe metadata depth
- maximum safe metadata entries
- no global metrics registry
- no static mutable cache
- no persistent subscriptions
- no background timers
- no unbounded arrays
- no duplicate full source copies
- no full event payload retention
- no full Timeline duplication

When limits are reached:

- reject
- warn and truncate safe optional data
- or omit category

Behavior must follow `MetricsPolicy`.

Never truncate critical execution identity or status data silently.

## TODO 33 - Concurrent Build Isolation

Ensure Metrics Engine is safe for parallel executions.

Requirements:

- no shared mutable builder state
- one build cannot affect another
- same stage IDs across executions do not collide
- event sequence values are execution-local
- warnings remain execution-local
- policy resolution remains build-local
- parallel builds return independent snapshots
- no singleton mutable accumulators
- injected dependencies must be thread-safe or execution-scoped

Add explicit concurrency tests using multiple execution snapshots.

## TODO 34 - Immutability

Metrics Engine must not mutate:

- `TimelineSnapshot`
- Timeline entries
- `ExecutionSpan`
- `StageSpan`
- event array
- source events
- event payloads
- event metadata
- `MetricsPolicy`
- dependency configuration
- provider usage summaries
- safety summaries
- confidence summaries

Public output must be readonly.

Use:

- readonly types
- immutable builders
- defensive copies
- `Object.freeze` or repository equivalent where appropriate

Avoid unnecessary deep cloning of large source objects.

Add mutation-protection tests.

## TODO 35 - Public API Boundary

Recommended public exports:

- `MetricsService`
- `MetricsBuilder`
- `MetricsBuildInput`
- `MetricsBuildResult`
- `MetricsSnapshot`
- `MetricsPolicy`
- `MetricAvailability`
- `ExecutionMetrics`
- `StageMetrics`
- `ProviderMetrics`
- `TokenMetrics`
- `SafetyMetrics`
- `ConfidenceMetrics`
- `RetryMetrics`
- `FallbackMetrics`
- `MetricWarning`
- `MetricsValidationResult`
- Metrics error types
- `MetricsQuery`

Keep internal:

- mutable category builders
- source indexes
- event correlation maps
- sanitization internals
- normalization helpers
- snapshot assembly state
- validation implementation details

Avoid circular barrel imports.

Do not expose Event System internals through Metrics public exports.

## Part 2 Completion Checkpoint

Part 2 is complete when the implementation specification now covers:

- canonical build input
- metrics policy
- metric availability
- source precedence
- execution calculation
- stage calculation
- provider calculation
- token calculation
- safety calculation
- confidence calculation
- retry calculation
- fallback calculation
- metrics validation
- warning model
- error model
- immutable snapshot
- canonical build pipeline
- service facade
- query API
- Timeline integration
- Event integration
- sanitization
- limits
- memory safety
- concurrency isolation
- immutability
- public API boundaries

Do not begin Phase 4.3J.4.

Continue only with Part 3 of Phase 4.3J.3, which must cover comprehensive
testing, compatibility, documentation, quality gates, and completion
requirements.
