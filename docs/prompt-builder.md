# Prompt Builder

Phase 4.3C adds the pure Prompt Builder layer under `src/ai/prompt/`.

The builder converts a validated deterministic requirements pipeline result into
provider-neutral AI messages. It does not call a provider, parse responses,
enrich requirements, run safety checks, use memory, perform retrieval, stream,
or integrate with the CLI.

## Input And Output

The prompt layer defines:

```ts
type ValidatedRequirementsAnalysis = PipelineResult;
```

This preserves the existing Phase 4.2 deterministic contract and avoids adding a
new core type during the prompt-only phase. `PipelineResult` supplies the source
input, deterministic `RequirementsAnalysis`, clarification questions, and the
validation report.

`buildPrompt()` returns `BuiltPrompt`:

- `messages`: provider-neutral `system` and `user` messages.
- `estimatedTokens`: deterministic approximate input token count.
- `templateId` and `templateVersion`: the versioned prompt template used.
- `includedSections` and `excludedSections`: final section names after budget
  fitting.
- `warnings`: token trimming warnings.
- `tokenBudget` and `trimReport`: budget and allocation details.

## Default Template

The only built-in template is:

```text
requirements-enrichment@1.0.0
```

The template contains an immutable system prompt, version, description,
sections, output schema, and metadata. The expected JSON schema is embedded in
the system message and deep-frozen with the template.

Required sections:

- Original User Input
- Goal
- Functional Requirements
- Actors

Optional medium-priority sections:

- Business Rules
- Constraints
- Clarification Questions
- Validation Issues

Optional low-priority sections:

- Metadata
- Entities
- Examples
- Notes

## Token Budgeting

No tokenizer library is used. Tokens are approximated as UTF-8 bytes divided by
four and rounded up.

Defaults:

- Maximum context tokens: `8192`
- Reserved output tokens: `2048`
- Reserved system tokens: estimated from the system message, output schema, and
  fixed user instruction

The caller can override `maximumContextTokens`, `reservedOutputTokens`, and
`reservedSystemTokens` through `BuildPromptOptions`.

## Trimming Rules

The builder is deterministic:

- System prompt and output schema are never trimmed.
- Required sections are never trimmed.
- Optional sections can be trimmed by their `maxTokens` limit.
- If the prompt still exceeds the available section budget, optional sections
  are excluded from lowest priority to highest priority.
- Within the same priority, later template sections are excluded first.
- If required sections cannot fit, `PromptError` with code
  `TOKEN_BUDGET_EXCEEDED` is thrown.

Every empty, max-token-trimmed, or budget-excluded section is recorded in the
trim report.

## Validation

Template validation rejects:

- Empty system prompt
- Duplicate section names
- Missing required sections
- Invalid priorities
- Negative token limits
- Invalid versions

The registry rejects duplicate template IDs. Template IDs are normalized
case-insensitively for registry lookup.

## Purity Boundary

The prompt layer imports only deterministic requirements types and provider
message types. It has no provider factories, network access, parser, safety,
enrichment, confidence, context engine, memory, RAG, tools, streaming, or CLI
integration.
