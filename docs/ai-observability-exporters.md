# ORIVOX AI Observability Exporters

Phase 4.3J.6 adds pure export transformations for AI observability execution reports.

Exporters consume only `ExecutionReportSnapshot`. They do not rebuild reports, recalculate metrics, rerun diagnostics, write files, call providers, publish events, inspect upstream source snapshots, or perform network I/O.

Part 4 completes quality gates, Definition of Done verification, stop-condition review, roadmap closure, and the final implementation report.

## Scope

Implemented formats:

- `json`
- `markdown`
- `text`

Implemented modules live under `src/ai/observability/exporters/`:

- `export.types.ts`
- `export-errors.ts`
- `export-format.ts`
- `export-context.ts`
- `export-policy.ts`
- `export-warnings.ts`
- `export-validator.ts`
- `exporter-registry.ts`
- `export-projection.ts`
- `export-builder.ts`
- `json-exporter.ts`
- `markdown-exporter.ts`
- `text-exporter.ts`
- `export-service.ts`
- `export-query.ts`
- `index.ts`

## Dependency Direction

Exporter dependency direction is one-way:

`Events -> Timeline -> Metrics -> Diagnostics -> Execution Reports -> Exporters`

Exporters use public report contracts only. No upstream observability module imports Exporters.

## Public API

Stable public contracts include:

- `ExecutionReportExportService` / `ExportService`
- `ExecutionReportExportBuilder` / `ExportBuilder`
- `ExecutionReportExporterRegistry` / `ExporterRegistry`
- `ExecutionReportExporter`
- `JsonExecutionReportExporter`
- `MarkdownExecutionReportExporter`
- `TextExecutionReportExporter`
- `ExecutionReportExportRequest` / `ExportRequest`
- `ExportResult`
- `ExecutionReportExportSnapshot` / `ExportSnapshot`
- `ExecutionReportExportFormat` / `ExportFormat`
- `ExecutionReportExportPolicy` / `ExportPolicy`
- `ResolvedExecutionReportExportPolicy` / `ResolvedExportPolicy`
- `ExecutionReportExportContext`
- `ExecutionReportExportValidationResult` / `ExportValidationResult`
- `ExecutionReportExportWarning` / `ExportWarning`
- `ExecutionReportExportError`
- `executionReportExportQuery`

Primary entry points:

- `createExecutionReportExportService(dependencies)`
- `exportExecutionReportJson(report, options)`
- `exportExecutionReportMarkdown(report, options)`
- `exportExecutionReportText(report, options)`
- `exportExecutionReport(request)`

The service exposes both APIs:

- `export({ report, format, policy, context })` returns `ExportResult` with `ok`.
- `exportOrThrow({ report, format, policy, context })` returns `ExportSnapshot` or throws `ExecutionReportExportError`.
- `exportReport(report, options)`, `exportJson`, `exportMarkdown`, and `exportText` are convenience throw-on-error methods.

## Exporter Contract

Each exporter implements:

```ts
interface ExecutionReportExporter {
  readonly format: ExportFormat;
  export(
    report: ExecutionReportSnapshot,
    policy: ResolvedExportPolicy,
    context: ExecutionReportExportContext
  ): ExporterResult;
}
```

Exporters are stateless, deterministic, side-effect free, and return an intermediate safe result that the builder validates before constructing `ExportSnapshot`.

## Export Context

`ExecutionReportExportContext` is resolved once per export and is immutable.

Fields:

- `clock`
- `schemaVersion`
- `exporterVersion`
- `createdAt`
- `lineSeparator`
- `indentation`
- `maximumContentLength`
- `maximumLineLength`
- `locale`
- `newlineAtEnd`
- `metadataPolicy`

Defaults are deterministic. The default clock returns `1970-01-01T00:00:00.000Z`; callers inject a clock when export creation time matters.

Unsupported context fields fail validation. Exporters do not read `process.env`, the current working directory, terminal width, or global environment state.

## Policy

`ExecutionReportExportPolicy` is resolved before exporter invocation.

Resolved policy includes section booleans, `includeUnavailableSections`, `includeEmptySections`, `includeDiagnosticEvidence`, `includeSourceSummary`, `prettyPrint`, `indentation`, line separator settings, content limits, truncation behavior, and `freezeOutput`.

Policy filtering is presentation-only:

- report identity, status, and outcome are always preserved
- source report truth is not changed
- unavailable values are not converted to zero or empty strings
- critical diagnostics and validation errors are not silently hidden; omission emits warnings
- conflicting policy/context formatting options fail validation

## Registry

`ExporterRegistry` registers exporters by format, rejects duplicates, preserves deterministic registration order, and resolves exporters by normalized format.

Built-ins:

- `json`
- `markdown`
- `text`

There is no plugin loading, filesystem scanning, dynamic import, or filename-based inference.

## Format Normalization

Canonical formats:

- `json`
- `markdown`
- `text`

Supported aliases:

- `md` -> `markdown`
- `txt` -> `text`
- `plain` -> `text`
- `plaintext` -> `text`

Normalization trims whitespace, case-normalizes with `en-US`, rejects unknown values, rejects empty strings, rejects path-like values, rejects file extensions, rejects MIME types, and never infers format from filenames.

## JSON Export

JSON content is a canonical machine-readable envelope:

```json
{
  "exportSchemaVersion": "1.0",
  "exporterVersion": "1.0",
  "format": "json",
  "reportId": "...",
  "executionId": "...",
  "createdAt": "...",
  "report": {},
  "exportMetadata": {},
  "warnings": [],
  "validation": {}
}
```

JSON projection preserves report schema/version, report status, execution outcome, summary, canonical section order, availability states, diagnostics severity, recommendation priority, warning source, validation state, and sanitized metadata.

JSON output supports compact and pretty modes. Indentation is integer-only, bounded, deterministic, and ignored when `prettyPrint` is false.

The builder validates JSON by stringify/parse and checks root shape, identity consistency, section order, content limits, schema version, forbidden content, and unsupported values.

The serialized JSON envelope and returned snapshot use the same final validation metrics. `contentLength`, `lineCount`, `exportedSections`, and validation status are stabilized before the snapshot is returned.

## Markdown Export

Markdown output is a human-readable projection with deterministic headings:

- H1 document title
- H2 top-level report sections
- H3 section details when needed

Markdown uses escaped tables for identity, summary, stages, timeline, warnings, validation, and scalar section values. Lists are used for diagnostics, evidence, and recommendations.

Markdown rendering escapes user-controlled values to prevent heading injection, blockquote injection, table corruption, link injection, code-fence breakout, raw HTML execution, ANSI output, and terminal control codes.

## Plain Text Export

Plain text output is readable in terminals, log viewers, CI, and basic text editors.

It uses ASCII headings, deterministic key-value lines, stable indentation, configured line separators, deterministic wrapping, no colors, no terminal width detection, no cursor control, and no progress output.

## Sanitization And Limits

Exporters apply defense-in-depth sanitization even though reports are already sanitized.

Defense includes:

- recursive traversal
- bounded depth
- bounded entries
- cycle detection
- unsafe getter avoidance
- prototype pollution key removal
- secret-like key detection
- secret-like value redaction
- BigInt normalization to string
- NaN and Infinity removal
- ANSI/control character removal

Limits include content length, line length, sections, timeline entries, stage entries, diagnostics, recommendations, warnings, evidence, metadata entries, string length, and depth.

Truncation behavior is deterministic:

- `reject`
- `truncate-with-warning`
- `omit-optional-with-warning`

Identity fields and validation failures are preserved before optional content.

## Hardening Coverage

Part 3 coverage focuses on behavior that must remain stable across later exporter work:

- spoofed format rejection for paths, filenames, extensions, MIME types, empty input, and control input
- alias handling for `md`, `txt`, `plain`, and `plaintext`
- recursive sanitization of dangerous keys, prototype-pollution keys, getter-backed values, cycles, non-plain objects, secret-like keys, and secret-like values
- deterministic detail limits for timeline entries, diagnostics, evidence, recommendations, and warnings
- Markdown escaping for raw HTML and unsafe links
- plain-text newline and wrapping behavior
- immutable registry results and duplicate registration rejection
- custom exporter validation failure isolation
- service-level builder failure isolation and safe error redaction
- concurrent export determinism without source report mutation

## Failure Model

Throwing entry points raise `ExecutionReportExportError`. Result-returning entry points return `ExportResult` with `ok: false` and the same typed error.

Exporter failures are contained by the builder and service layers. Malformed custom exporter output is validated before a snapshot is returned. Generic thrown errors are converted to `ExecutionReportExportError`, with secret-like values and home-directory paths redacted from messages.

## Snapshot Model

`ExportSnapshot` is immutable and contains one export for one report.

Fields include:

- `exportSchemaVersion`
- `exporterVersion`
- `exportId`
- `format`
- `content`
- `contentType`
- `characterEncoding`
- `createdAt`
- `reportId`
- `executionId`
- `reportSchemaVersion`
- `reportVersion`
- `contentLength`
- `lineCount`
- `metadata`
- `warnings`
- `validation`

No filename, filesystem path, URL, byte stream, source report reference, or external resource reference is included.

## Query API

`executionReportExportQuery` is a read-only facade over `ExportSnapshot`.

Query helpers include:

- `getFormat`
- `getContent`
- `getContentType`
- `getEncoding`
- `getReportId`
- `getExecutionId`
- `getWarnings`
- `getValidation`
- `getMetadata`
- `getContentLength`
- `getLineCount`
- `getDocument`
- `getExportedSections`
- `getOmittedSections`
- `hasWarnings`
- `isValid`
- `isJson`
- `isMarkdown`
- `isText`
- `wasTruncated`
- `wasSanitized`

## Future Integration

Application adapters consume exported content. The core exporter layer intentionally does not provide filesystem writing, storage, uploads, dashboards, analytics, notifications, or streaming. Future CLI, storage, or enterprise reporting modules can call the exporter service and own those side effects outside the observability pipeline.

## Explicit Out Of Scope

The exporter implementation does not include PDF, CSV, HTML, DOCX, filesystem writing, database storage, REST APIs, email, Slack, upload, cloud storage, dashboarding, analytics, history, trend analysis, alerting, notifications, streaming, OpenTelemetry, Prometheus, Grafana, Architecture Intelligence, Blueprint Generator, or Decision Engine behavior.

## Examples

JSON:

```ts
const result = exportService.export({
  report,
  format: 'json',
  policy: {
    prettyPrint: true,
    indentation: 2,
    includeDiagnostics: true,
    includeRecommendations: true,
    includeWarnings: true,
    includeValidation: true,
    includeMetadata: true,
  },
});

if (!result.ok) {
  handleExportError(result.error);
  return;
}

const json = result.value.content;
```

Markdown:

```ts
const result = exportService.export({
  report,
  format: 'markdown',
  policy: {
    includeTimeline: true,
    includeStages: true,
    includeDiagnostics: true,
    includeRecommendations: true,
    includeWarnings: true,
    includeValidation: true,
  },
});

if (!result.ok) {
  handleExportError(result.error);
  return;
}

const markdown = result.value.content;
```

Text:

```ts
const result = exportService.export({
  report,
  format: 'text',
  policy: {
    includeTimeline: false,
    includeDiagnostics: true,
    includeRecommendations: true,
    maximumLineLength: 100,
  },
});

if (!result.ok) {
  handleExportError(result.error);
  return;
}

const text = result.value.content;
```

Examples do not write files or print automatically.

## Verification

Verified commands:

- `npm run typecheck`
- `npm run lint`
- `npm run build && node --test "dist/tests/ai/execution-report-exporters.test.js"`
- `npm run test`
- `npm run test:coverage`

## Final Implementation Report

Phase: `4.3J.6 Exporters`

Status: Complete

Repository audit:

- inspected `ExecutionReportSnapshot`, report validator, report sanitizer/error redaction, report constants, immutable report contracts, exporter contracts, exporter validators, renderer utilities, public barrels, and node:test conventions
- reused `ExecutionReportSnapshot`, `REPORT_SCHEMA_VERSION`, `REPORT_SECTION_ORDER`, `isReportSectionId`, `safeReportErrorMessage`, `deepFreeze`, report safe metadata contracts, and existing `ExportResult` success/failure convention
- preserved dependency direction: `Events -> Timeline -> Metrics -> Diagnostics -> Execution Reports -> Exporters`
- narrowed AI Orchestrator observability imports to the events barrel so it does not transitively depend on Exporters

Files added under `src/ai/observability/exporters/`:

- `export.types.ts`
- `export-errors.ts`
- `export-format.ts`
- `export-context.ts`
- `export-policy.ts`
- `export-warnings.ts`
- `export-validator.ts`
- `exporter-registry.ts`
- `export-projection.ts`
- `export-builder.ts`
- `json-exporter.ts`
- `markdown-exporter.ts`
- `text-exporter.ts`
- `export-service.ts`
- `export-query.ts`
- `index.ts`

Files modified:

- `src/ai/observability/index.ts`: exports Exporters after Execution Reports
- `src/ai/index.ts`: exposes the observability public API through the AI barrel
- `src/ai/orchestrator/ai-engine.ts`: imports observability events directly instead of the broad observability barrel
- `src/ai/orchestrator/step-runner.ts`: imports event names directly from the events barrel
- `src/ai/orchestrator/execution-context.ts`: imports `ExecutionEventScope` from the events barrel
- `src/ai/orchestrator/orchestrator.types.ts`: imports `EventBus` from the events barrel
- `tests/ai/execution-report-exporters.test.ts`: verifies request validation, registry behavior, JSON, Markdown, text, sanitization, truncation, limits, availability, warnings, errors, metadata, query API, immutability, determinism, concurrency, compatibility, and serialization
- `docs/ai-observability-exporters.md`: documents architecture, formats, policy, limits, sanitization, Query API, examples, future integration, out-of-scope validation, and final report
- `README.md`: marks AI Observability Exporters complete after the final quality gates pass

Implemented components:

- `ExportService`
- `ExportBuilder`
- `ExporterRegistry`
- `ExportValidator`
- `ExportQuery`
- JSON Exporter
- Markdown Exporter
- Plain Text Exporter
- immutable `ExportSnapshot`
- `ExportPolicy`
- warnings
- errors
- validation

Supported formats:

- JSON
- Markdown
- Plain Text

Security review:

- recursively sanitizes exported values
- removes dangerous keys and prototype-pollution keys
- avoids getters by reading data descriptors only
- detects cycles and removes recursive references
- removes non-plain objects
- normalizes BigInt to string
- removes NaN and Infinity
- removes ANSI/control characters
- redacts secret-like values
- rejects unsafe Markdown, raw HTML, unsafe links, and forbidden secret-like content during validation

Performance and memory review:

- expected complexity is `O(R + C)`, where `R` is report elements and `C` is rendered characters
- exporters allocate per export and retain no report references, source snapshots, provider payloads, mutable caches, history, or global buffers
- concurrency tests verify no warning, metadata, report, policy, or registry leakage between parallel exports

Test results:

- compilation: `npm run typecheck` passed
- lint: `npm run lint` passed
- exporter tests: `npm run build && node --test "dist/tests/ai/execution-report-exporters.test.js"` passed, 15 tests
- observability regression: exporter, execution report, execution report hardening, and orchestrator tests passed, 51 tests
- full regression: `npm run test` passed, 715 tests
- coverage: `npm run test:coverage` passed with all-files line coverage 89.15%, branch coverage 82.59%, function coverage 93.13%

Compatibility:

- compatible with Execution Reports, Diagnostics, Metrics, Timeline, Event System, and AI Orchestrator
- no upstream observability module imports Exporters
- no exporter writes files, calls networks, calls providers, publishes events, rebuilds reports, recalculates metrics, reruns diagnostics, or replays events

Known limitations:

- no PDF exporter
- no HTML exporter
- no filesystem writing
- no upload
- no dashboard
- no analytics

Final observability pipeline:

```text
AI Orchestrator
  -> Event System
  -> Timeline Engine
  -> Metrics Engine
  -> Diagnostics Engine
  -> Execution Reports
  -> Exporters
     -> JSON
     -> Markdown
     -> Plain Text
```

## Roadmap Status

- [x] 4.3J.1 Event System
- [x] 4.3J.2 Timeline Engine
- [x] 4.3J.3 Metrics Engine
- [x] 4.3J.4 Diagnostics Engine
- [x] 4.3J.5 Execution Reports
- [x] 4.3J.6 Exporters Part 1: JSON, Markdown, PlainText
- [x] 4.3J.6 Exporters Part 2: format rules, projection, sanitization, limits, public API
- [x] 4.3J.6 Exporters Part 3: test architecture, security, performance, and hardening coverage
- [x] 4.3J.6 Exporters Part 4: quality gates, Definition of Done, stop-condition review, final implementation report
- [x] 4.3J.6 Exporters

Phase 4.3J AI Observability is complete.
