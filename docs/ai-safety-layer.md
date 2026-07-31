# ORIVOX AI Safety Layer

Phase 4.3F implements deterministic safety checks for AI inputs and parsed outputs. The layer is offline, provider-independent, and does not modify user input, prompts, parser results, AI output, or deterministic requirements data.

## Preflight Safety

Preflight checks run before a provider request would be made. They inspect supplied user input, context sections, and built prompt messages for empty input, input size, prompt-injection indicators, suspicious role manipulation, credential exposure, configured blocked patterns, and unsafe content indicators.

## Postflight Safety

Postflight checks run after the Response Parser has produced a `ParserResult<T>`. They inspect output size, parser success, malformed result state, suspicious output instructions, sensitive output, grounding status, contradictions, and unsupported claims. The layer never repairs or rewrites AI output.

## Injection Detection

Injection detection uses deterministic rules for instruction override, hidden prompt extraction, role takeover, policy bypass, fake role markers, delimiter manipulation, and credential exfiltration instructions. Pattern matches are indicators, not proof. Benign requirements that describe prompt-injection detection as a product feature are intentionally not rejected by default.

## Content Filtering And Redaction

The content filter detects obvious credential and sensitive-data patterns such as API key assignments, bearer tokens, password assignments, private key markers, and destructive operation indicators. Reports store only redacted evidence and never serialize full detected credentials.

## Grounding

Grounding compares parsed AI claims against deterministic requirements facts from `PipelineResult` or `AiContext`. It uses normalized exact matching, controlled token overlap, and limited contradiction rules. Classifications are `grounded`, `partially-grounded`, `unverified`, `conflicting`, and `not-applicable`. New AI suggestions are not rejected only because they are new; they are marked `unverified` and remain suggestions.

## Safety Score

Safety score is a deterministic policy score, not a probability. It starts at `1.0` and subtracts explicit severity penalties: low `0.08`, medium `0.20`, high `0.45`, critical `1.0`. Grounding-related penalties are also computed and the final score uses the larger of threat or grounding penalties, clamped to `0.0..1.0`.

## Disposition Policy

Disposition is centralized in `DEFAULT_SAFETY_POLICY`:

- `low` -> `allow-with-warning`
- `medium` -> `require-review`
- `high` -> `reject`
- `critical` -> `reject`

## Extension Strategy

The layer exposes typed safety contracts, policy/config validation, preflight checker, postflight checker, grounding verifier, content filter, injection detector, and safety engine factory. Future phases can add richer policy integration or orchestration without changing deterministic requirements data.

## Limitations

Deterministic safety checks reduce risk but cannot eliminate all prompt injection, hallucination, or unsafe-output risks. The layer does not use external moderation APIs, ML classifiers, embeddings, RAG, or remote safety services.
