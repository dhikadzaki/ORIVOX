# ORIVOX AI Observability Diagnostics Engine

Phase 4.3J.4 adds deterministic diagnostics for AI observability. Diagnostics explain execution health from one `TimelineSnapshot` and one `MetricsSnapshot` for the same execution. They are read-only, immutable by default, provider-agnostic, and safe to serialize.

Part 2 introduced the policy-led rule engine. Part 3 adds comprehensive testing, compatibility checks, documentation, and hardening. Part 4 records quality gates, the definition of done, stop conditions, final implementation report, and roadmap status. See `docs/ai-observability-diagnostics-part-2.md` and `docs/ai-observability-diagnostics-part-4.md` for phase details.

## Purpose

Diagnostics answer: what looks unhealthy, incomplete, slow, unsafe, low-confidence, retry-heavy, fallback-dependent, or data-quality-constrained for this execution?

Diagnostics do not repair, retry, control execution, call providers, subscribe to events, export telemetry, or produce user-facing reports.

## Architecture

Pipeline:

1. Accept a `TimelineSnapshot` and `MetricsSnapshot` with the same execution ID.
2. Resolve `DiagnosticsPolicy` and thresholds.
3. Resolve active `DiagnosticRule`s through `DiagnosticRuleRegistry`.
4. Evaluate rules against safe Timeline/Metrics data only.
5. Build diagnostics with stable identity and safe evidence/recommendations.
6. Deduplicate and sort diagnostics deterministically.
7. Validate the result and create an immutable `DiagnosticsSnapshot`.

The engine depends on Timeline and Metrics contracts only. It does not depend on EventBus, provider SDKs, AI provider adapters, CLI code, exporters, reports, telemetry, or cloud services.

## Rule Model

Rules use stable `DIAG_*` IDs and declare:

- `id`
- `version`
- `category`
- `title`
- `description`
- `defaultSeverity`
- `requiredInputs`
- optional `tags`
- `evaluate(context)`

Rules may return one finding, multiple findings, or `null`. Multi-finding rules are used for stage-local issues such as multiple slow stages or incomplete stages.

Custom rules can be supplied through `DiagnosticsBuildInput.rules` or `DiagnosticsServiceDependencies.rules`. Custom evidence and recommendations are sanitized before snapshot output.

## Severity

Severity values are ordered as:

1. `info`
2. `warning`
3. `error`
4. `critical`

Policy field `minimumSeverity` filters output. Informational findings are hidden by default unless `includeInfo` or `includeInformationalFindings` is enabled.

## Categories

Diagnostic categories are ordered deterministically:

1. `lifecycle`
2. `performance`
3. `provider`
4. `token`
5. `safety`
6. `confidence`
7. `retry`
8. `fallback`
9. `general`

Policy field `enabledCategories` controls category participation. `enabledRules` and `disabledRules` override rule-level participation explicitly.

## Evidence

Evidence is safe, bounded, and immutable. Evidence can include labels, primitive values, units, source, stage ID, provider ID, thresholds, comparisons, timestamps, and sanitized metadata.

Diagnostics never expose raw Timeline internals, source events, raw prompts, provider responses, credentials, SDK objects, authorization headers, cookies, chain-of-thought, or reasoning traces.

Policy controls:

- `includeEvidence`
- `maximumEvidenceEntries`
- `invalidEvidenceMode`

## Recommendations

Recommendations are advisory only. They include code, title, description, priority, category, and related rule ID.

Recommendations never trigger retries, provider calls, fallback, recovery, or execution changes.

Policy controls:

- `includeRecommendations`
- `maximumRecommendations`

## Policy

`DiagnosticsPolicy` controls:

- rule/category filtering
- strict input behavior
- partial Metrics handling
- incomplete Timeline handling
- unknown metric handling
- source inconsistency handling
- duplicate diagnostic behavior
- invalid evidence behavior
- minimum severity
- output limits
- immutability
- evidence/recommendation inclusion
- informational and healthy finding inclusion

Legacy aliases such as `slowExecutionMs`, `slowStageMs`, `lowConfidenceThreshold`, `highRetryThreshold`, and `highWarningThreshold` resolve into structured thresholds.

## Thresholds

Structured thresholds include:

- slow execution warning/error milliseconds
- slow stage warning/error milliseconds
- provider latency warning/error milliseconds
- low confidence warning/critical scores
- high retry warning/error counts
- high warning density
- high token usage warning/error counts
- fallback activation warning count

Thresholds are deterministic configuration values. Diagnostics do not derive thresholds from history or cross-execution data.

## Validator

Validation reports:

- `valid`
- `errors`
- `warnings`
- `checkedRules`
- `matchedRules`
- `skippedRules`
- `failedRules`
- `omittedDiagnostics`
- `unsafeEvidenceCount`
- `duplicateCount`

The validator checks duplicate diagnostics, invalid categories, invalid severities, invalid statuses, unsafe content, malformed evidence, malformed recommendations, and output limits.

## Snapshot

`DiagnosticsSnapshot` contains:

- execution ID
- status
- summary
- diagnostics
- warnings
- validation
- safe metadata
- creation timestamp
- schema version

Summary includes total counts, severity counts, category counts, status counts, highest severity, status, and partial flag.

Each diagnostic includes:

- `diagnosticId`
- `ruleId`
- `ruleVersion`
- `executionId`
- `fingerprint`
- category
- severity
- status
- title and description
- optional stage/provider/reason context
- evidence
- recommendations
- safe metadata

`id` remains an alias of `diagnosticId` for compatibility.

## Query API

Read-only query helpers include:

- `getDiagnostics()`
- `getAllDiagnostics()`
- `getDiagnosticById()`
- `getDiagnosticsByCategory()` / `getByCategory()`
- `getDiagnosticsBySeverity()` / `getBySeverity()`
- `getDiagnosticsByRuleId()` / `getByRuleId()`
- `getDiagnosticsByStatus()`
- `getDiagnosticsForStage()` / `getByStage()`
- `getDiagnosticsForProvider()` / `getByProvider()`
- `getCriticalDiagnostics()`
- `getErrorDiagnostics()`
- `getWarningDiagnostics()`
- `getRecommendations()`
- `getRecommendationsByPriority()`
- `getEvidence()`
- `isHealthy()`
- `isPartial()`

Query helpers never recalculate diagnostics and never mutate snapshots.

## Security

Diagnostics sanitize or omit sensitive content including:

- API keys
- bearer tokens
- passwords
- secrets
- raw prompts
- developer prompts
- system prompts
- raw provider responses
- request/response bodies
- authorization headers
- cookies
- SDK objects
- unsafe metadata
- chain-of-thought
- reasoning traces

Security filtering applies to metadata, evidence, recommendations, and serialized output.

## Determinism

Identical Timeline, Metrics, policy, thresholds, rules, and clock produce identical diagnostics, ordering, summaries, warnings, and JSON serialization.

Ordering is deterministic by severity bucket, category bucket, and stable rule/stage emission order. Fingerprints remain stable for identity and deduplication.

Diagnostics are execution-local. They never aggregate across executions and never use historical analytics.

## Limitations

Diagnostics are explanatory signals, not execution decisions. Correlation diagnostics intentionally describe correlation only and never claim causation.

Out of scope:

- Execution Reports
- Markdown reports
- JSON exporters
- OpenTelemetry
- Prometheus
- Grafana
- historical analytics
- anomaly detection
- machine learning diagnostics
- auto healing
- auto retry
- execution control
- Architecture Intelligence
- Blueprint Generator
- Decision Engine

## Future Consumers

Future modules may consume diagnostics as read-only input:

- Execution Reports
- Exporters
- CLI inspection views
- local debugging tools

Future consumers must not require Diagnostics to call providers, mutate execution state, subscribe to EventBus, or retain unsafe payloads.

## Phase Status

- [x] 4.3J.1 Event System
- [x] 4.3J.2 Timeline Engine
- [x] 4.3J.3 Metrics Engine
- [x] 4.3J.4 Diagnostics Engine
- [ ] 4.3J.5 Execution Reports
- [ ] 4.3J.6 Exporters
