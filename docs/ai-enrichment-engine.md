# AI Enrichment Engine

The AI Enrichment Engine turns already parsed and postflight-checked AI output into additive suggestions. It does not call providers, build prompts, parse responses, run safety checks, generate blueprints, or mutate deterministic requirements.

## Contract

Use `enrichAiResult` or `createAiEnrichmentEngine` from `src/ai/index.ts`.

Inputs:

- `deterministic`: the validated `PipelineResult` source of truth.
- `parserResult`: structured AI output from the Response Parser.
- `safety`: postflight safety result for the same parser output.
- `config`: enrichment enablement, categories, and `maxPerCategory`.
- `now`: optional timestamp override for deterministic tests.

Outputs:

- `deterministic`: a cloned, frozen copy of the deterministic pipeline result.
- `aiSuggestions`: active additive suggestions only.
- `executiveSummary`: present only when the executive-summary suggestion is active.
- `enrichmentMode`: `deterministic-only`, `ai-enriched`, or `ai-fallback`.
- `warnings`: user-visible safety and grounding warnings.
- `report`: counts, selected categories, rejected suggestions, parser status, and safety status.

## Safety Rules

- Deterministic requirements remain immutable source of truth.
- AI suggestions never overwrite, delete, or modify deterministic fields.
- Suggestions are created with `status: 'suggested'`; the engine never creates `accepted` suggestions.
- Missing parser output, invalid enrichment output, missing postflight safety, or failed postflight safety results in `ai-fallback`.
- Conflicting or rejected content is not returned in active `aiSuggestions`; rejected suggestions are visible only in `report.rejected`.
- Unverified suggestions may remain active, but they carry explicit warnings and remain suggestions only.

## Category Mapping

- `executiveSummary` maps to `executive-summary`.
- `suggestions.risks` maps to `risk-suggestion`.
- `suggestions.missingRequirements` maps to `missing-requirement`.
- `suggestions.architectureSuggestions` maps to `architecture-suggestion`.
- `suggestions.technologySuggestions` maps to `technology-suggestion`.
- `suggestions.improvementRecommendations` maps to `improvement-recommendation`.
- `suggestions.clarificationRecommendations` maps to `clarification-recommendation`.
- `requirement-summary` is reserved by the AI architecture but is not emitted by prompt template v1.

## Scope Boundary

This phase is only the enrichment layer. Provider execution, orchestration, CLI integration, confidence scoring, observability, memory, RAG, tools, MCP, agents, blueprint generation, and code generation remain out of scope.
