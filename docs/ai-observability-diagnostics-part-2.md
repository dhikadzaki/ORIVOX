# AI Observability Diagnostics Part 2

Part 2 expands the Diagnostics Engine into a policy-driven rule engine for deterministic, read-only analysis of Timeline and Metrics snapshots.

## Core Contract

- Input remains execution-scoped: `TimelineSnapshot` plus `MetricsSnapshot`.
- Diagnostics never subscribe to `EventBus` and never mutate source snapshots.
- Output is immutable by default and includes stable diagnostic identity.
- Rules are provider-agnostic and consume only safe Timeline/Metrics data.

## Rule Registry

Diagnostics are resolved through `DiagnosticRuleRegistry`.

- Built-in rules use stable `DIAG_*` rule IDs.
- Each rule declares `version`, `category`, `defaultSeverity`, `requiredInputs`, and optional `tags`.
- `createDiagnosticRuleRegistry()` can list, resolve, and register rules.
- `DiagnosticsBuildInput.rules` and `DiagnosticsServiceDependencies.rules` support caller-provided rules.
- Policy fields `enabledRules`, `disabledRules`, and `enabledCategories` control active rules.

## Diagnostic Identity

Each finding now includes:

- `diagnosticId`: stable `diag_*` identifier for the finding.
- `ruleId`: source rule ID.
- `ruleVersion`: source rule version.
- `executionId`: execution scope.
- `fingerprint`: deterministic hash derived from execution, rule, stage/provider, reason code, and evidence identity.

`id` remains as an alias of `diagnosticId` for existing consumers.

## Policy And Thresholds

`DiagnosticsPolicy` now includes:

- Category/rule filtering: `enabledCategories`, `enabledRules`, `disabledRules`.
- Input handling: `allowPartialMetrics`, `allowIncompleteTimeline`, `unknownMetricMode`, `inconsistentSourceMode`.
- Output handling: `duplicateDiagnosticMode`, `invalidEvidenceMode`, `minimumSeverity`, `freezeOutput`.
- Output controls: `includeEvidence`, `includeRecommendations`, `includeInformationalFindings`, `includeHealthyFindings`.
- Limits: `maximumDiagnostics`, `maximumWarnings`, `maximumRecommendations`, `maximumEvidenceEntries`.
- Thresholds: slow execution/stage, provider latency, confidence, retries, warning density, token usage, fallback activation.

Legacy threshold aliases such as `slowExecutionMs`, `slowStageMs`, and `lowConfidenceThreshold` still resolve into the structured `thresholds` object.

## Built-In Coverage

Built-in rules cover:

- Lifecycle: invalid timeline, incomplete execution, invalid terminal sequence, incomplete stages.
- Performance: slow execution, slow stages, stage dominance, high warning density, failed stages.
- Provider: failure, unavailable metrics, timeout, high latency.
- Token: unavailable usage, inconsistent totals, high usage.
- Safety: rejection, review required, warnings present.
- Confidence: low confidence, unavailable confidence, confidence cap.
- Retry: exhausted retry, high retry count, retryable failure observed.
- Fallback: fallback activated, fallback failed.
- General: invalid metrics, partial metrics, inconsistent metrics source, provider/fallback correlation.

## Sorting And Deduplication

Diagnostics are ordered deterministically by severity bucket, category bucket, and stable rule/stage emission order. Fingerprints remain stable for identity and deduplication.

Duplicate fingerprints are handled by policy:

- `reject`
- `keep-first`
- `keep-highest-severity`
- `merge-safe-evidence`

## Validation

Validation keeps `valid`, `errors`, and `warnings`, and adds:

- `checkedRules`
- `matchedRules`
- `skippedRules`
- `failedRules`
- `omittedDiagnostics`
- `unsafeEvidenceCount`
- `duplicateCount`

Unsafe diagnostic, evidence, or recommendation content is rejected, warned, or omitted according to policy.

## Query API

Diagnostics query helpers now include lookup by:

- status
- diagnostic ID
- rule ID
- category
- severity
- stage ID
- provider ID
- recommendation priority

Existing helpers such as `getCriticalDiagnostics`, `getWarningDiagnostics`, `getRecommendations`, and `getEvidence` remain available.
