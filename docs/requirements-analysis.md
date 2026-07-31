# Requirements Analysis

ORIVOX Phase 4.2 converts a natural-language software project description into
a validated, versioned Requirements Analysis. It works without an AI provider.

## Commands

```bash
orivox requirements analyze [--deterministic] [--no-save] [--format terminal|json|markdown] "<description>"
orivox requirements show [--format terminal|json|markdown]
orivox requirements questions [--format terminal|json|markdown]
orivox requirements export --format json|markdown
orivox requirements clear
orivox requirements session [--deterministic]
```

`--provider` remains a leading global option:

```bash
orivox --provider ollama requirements analyze "<description>"
```

`--deterministic` guarantees that the command makes no provider analysis call.
`--no-save` prevents Requirements repository and Brain Memory mutation.

## Analysis Model

The schema version begins at `1`. The aggregate contains:

- Project goal and problem statement
- Stakeholders and actors
- Functional and non-functional requirements
- Business rules, constraints, and assumptions
- Entities, bounded contexts, and domain events
- Risks, ambiguities, and clarification questions
- Scope, status, confidence, mode, provenance, and timestamps

Statuses are `COMPLETE`, `PARTIAL`, `NEEDS_CLARIFICATION`, and `OUT_OF_SCOPE`.
Every extracted item records confidence, confirmation, provenance, and source
evidence when it came from explicit input.

Provider suggestions use `AI_SUGGESTION` provenance and remain `UNCONFIRMED`.
They cannot set aggregate status, IDs, confidence, timestamps, or persistence
behavior and cannot satisfy deterministic information gaps.

## Deterministic Analysis

The deterministic pipeline validates input, preserves source text, performs
Unicode-aware normalization, segments statements, extracts only evidence-backed
items, recognizes existing quality and technology vocabulary, reconciles exact
duplicates, identifies conservative gaps, and produces stable clarification
questions.

Descriptions are limited to 32 KiB UTF-8. Missing facts remain absent; ORIVOX
does not invent actors, entities, constraints, contexts, events, or measures.

## Interactive Session

`requirements session` resumes the persisted session when one exists. A new
session first asks for a project description, then presents clarification
questions. Each answer is stored as a turn and re-runs the same Requirements
pipeline.

Session commands:

```text
/menu
/help
/status
/questions
/save
/export json
/export markdown
/undo
/clear yes
/quit
```

Turns are persisted automatically. `/save` publishes the current analysis to
the authoritative analysis file. `/quit` keeps the session available for a
later resume even when the current analysis has not been published.

## Persistence

```text
.orivox/requirements-analysis.json
.orivox/requirements-session.json
```

Both files are separate from strict workspace configuration. Values are
validated before save and after load, written through an exclusive lock and
atomic rename, and limited to schema version `1`. Unknown fields and unsupported
versions fail safely. Clear operations do not delete workspace configuration,
Knowledge, source files, or generic Brain Memory.

## Provider And Privacy Boundary

Provider-backed analysis sends only the explicit project description and a
bounded deterministic summary. It does not send source code, repository files,
Workspace objects, environment variables, credentials, Brain Memory, or
Knowledge Repository objects.

Provider output must be one strict candidate JSON object. Malformed, oversized,
or schema-invalid output is discarded and deterministic fallback is used. Raw
provider output, provider metadata, and vendor errors are never persisted.

Requirements and session files contain local plaintext project information.
Users should avoid putting secrets in descriptions, understand that command-line
arguments may be visible in shell history, and explicitly manage exported JSON
or Markdown as potentially sensitive project documentation.
