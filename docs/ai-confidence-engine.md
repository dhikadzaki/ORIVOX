# AI Confidence Engine

Phase 4.3H implements deterministic AI confidence scoring for active AI enrichment suggestions. AI confidence is a deterministic policy score, not a calibrated probability, not proof that a suggestion is correct, and not a replacement for human review.

## Separation From Deterministic Confidence

Deterministic requirements confidence remains unchanged. Explicit deterministic facts may be `1.0`, deterministic inferences may be `0.7`, and unknown data remains `0`. AI confidence is reported separately in `AiConfidenceReport.deterministicConfidence` only as a reference value. The engine never averages, adds, overwrites, or presents AI confidence as deterministic confidence.

## Factors And Weights

Default weights are immutable policy values and sum to `1.0`:

- `grounding`: `0.28`
- `evidence`: `0.18`
- `consistency`: `0.14`
- `specificity`: `0.10`
- `parser-quality`: `0.10`
- `safety`: `0.10`
- `provenance`: `0.05`
- `completeness`: `0.05`

Weights are configurable through `AiConfidenceOptions.policy.factorWeights`. Invalid, negative, non-finite, or non-1.0 totals are rejected.

## Grounding Mapping

- `grounded`: `1.00`
- `partially-grounded`: `0.70`
- `unverified`: `0.35`
- `not-applicable`: `0.60`
- `conflicting`: `0.00`

Grounding is one factor, not the entire score. Conflicting grounding triggers a hard override to zero.

## Safety Mapping

- `allow`: `1.00`
- `allow-with-warning`: `0.70`
- `require-review`: `0.35`
- `reject`: `0.00`

The engine consumes Phase 4.3F safety results. It does not recalculate safety threats.

## Score Caps

- Unverified grounding: max `0.49`
- `require-review` safety: max `0.49`
- Partially grounded: max `0.79`
- Missing provenance: max `0.79`
- Recovered parser output: max `0.79`

When multiple caps apply, the most restrictive cap wins.

## Hard Overrides

These rules force confidence to zero:

- Conflicting grounding
- Safety disposition `reject`
- Critical safety threat
- High-severity conflict threat
- Parser failure
- Invalid or empty suggestion

Hard overrides are reported per suggestion in `appliedOverrides`.

## Label Boundaries

- `0`: `zero`
- `0.01..0.49`: `low`
- `0.50..0.79`: `medium`
- `0.80..1.00`: `high`

Scores are clamped to `0..1` and rounded for reporting to avoid false precision.

## Aggregate Reporting

Overall AI confidence uses the mean of active suggestion confidence values. The report also includes median score, counts by label, counts by category, counts by grounding status, factor summaries, applied policy names, warnings, and the deterministic confidence reference.

Rejected audit-only enrichment suggestions are not scored as active suggestions.

## Explanation Generation

Explanations are deterministic strings assembled from factor reasons, caps, and overrides. No LLM is used to explain confidence.

## Provisional Confidence Migration

Phase 4.3G introduced a compatibility `AiEnrichmentSuggestion.confidence` field based only on grounding. Phase 4.3H preserves that field but populates it from the final Confidence Engine. The full explanation, factors, caps, and overrides are available in `AiEnrichedResult.confidenceReport` or from `scoreAiConfidence`.

## Limitations

The engine scores metadata quality, grounding, safety, parser quality, evidence, specificity, consistency, provenance, and completeness using deterministic rules. It does not know whether a suggestion is ultimately correct, does not call providers, does not use model self-confidence, does not perform semantic AI analysis, and does not automatically accept suggestions.
