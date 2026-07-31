# ORIVOX Response Parser

Phase 4.3E implements the Response Parser layer described in `docs/ai-layer-architecture.md`.

## Scope

The parser transforms an `AiResponse` into an immutable `ParserResult<T>`. It is provider-independent and only reads the normalized `AiResponse.content` plus normalized metadata. It does not execute providers, enrich requirements, score confidence, run safety checks, orchestrate pipelines, stream, call tools, or integrate with the CLI.

## Validation Policy

The parser is strict by default.

- Unknown fields are rejected when strict mode is enabled unless the schema explicitly allows `additionalProperties: true`.
- Missing required fields fail parsing.
- Type mismatches fail parsing.
- String length, number range, and array item limits fail parsing when declared by the schema.
- Duplicate JSON object keys are rejected when they are detectable in the raw JSON text before `JSON.parse`.

## Supported Input

- Plain JSON objects or arrays.
- JSON wrapped in a Markdown code fence, including `json`-labeled fences.
- Leading/trailing whitespace.
- CRLF or CR line endings.
- Unicode text normalized to NFC.

## Recovery Strategy

Recovery is intentionally limited to formatting quirks:

- Remove BOM.
- Normalize line endings.
- Normalize Unicode to NFC.
- Trim boundary whitespace.
- Remove a single surrounding Markdown JSON code fence.

The parser does not interpret natural language and does not repair invalid semantic structures. XML, YAML, HTML, prose-wrapped answers, and malformed JSON are rejected.

## Error Model

Parser failures return `ParserResult.success === false` with typed issues in `report.errors`. Parse and validation failures are returned as data, not thrown exceptions.

Supported parser error codes include:

- `INVALID_JSON`
- `INVALID_SCHEMA`
- `EMPTY_RESPONSE`
- `TOO_LARGE`
- `UNSUPPORTED_FORMAT`
- `UNKNOWN_FIELD`
- `MISSING_FIELD`
- `TYPE_MISMATCH`
- `NORMALIZATION_FAILED`
- `DUPLICATE_KEY`

## Reports

Every result includes a parse report with input size, output JSON size, normalization steps, warnings, recovered formatting issues, and errors.
