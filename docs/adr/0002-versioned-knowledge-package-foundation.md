# ADR 0002: Versioned Knowledge Package Foundation

## Status

Accepted.

## Context

The original Knowledge module exposed static architecture catalogs. It had no
canonical record model, source attribution, relationship graph, package
lifecycle, measurable coverage model, or controlled path for expanding the
corpus. Learning accepted candidates into Memory, but permanent Knowledge had
to remain separate from runtime observations and project Context.

Phase 3.5 requires a durable foundation that can grow without making Knowledge
a reasoner, allowing an LLM to verify claims, or treating file presence as
coverage. The first delivery also needs to be useful and honest without
claiming that the global software architecture corpus is complete.

## Decision

- Define canonical TypeScript contracts for knowledge records, sources,
  relationships, manifests, taxonomy units, work queues, coverage, and install
  progress.
- Keep authored data under `data/knowledge/` and framework code under
  `src/core/brain/knowledge/`.
- Load bundled packages through a `KnowledgePackageSource` port. The initial
  adapter uses static JSON imports so the core does not depend on filesystem
  discovery.
- Admit only `ready` packages after deterministic validation of versions,
  dependencies, ownership, references, counts, checksums, taxonomy mappings,
  and relationship integrity.
- Use full package replacement for strictly newer semantic versions and rebuild
  derived text and relationship indexes after installation. Build and verify
  candidate registry maps before atomically replacing live state.
- Track relationship and source ownership internally so upgrades remove only
  package-owned edges and sources. Reject upgrades that break cross-package
  references or installed dependent version ranges.
- Keep the `Knowledge` facade read-only. Learning may coordinate package
  installation, but candidate proposals remain in Memory and have no automatic
  promotion path.
- Store explicit source claim references and relationship evidence. Structural
  validation does not claim to fact-check those sources.
- Track coverage against concrete taxonomy units. Work-queue status and package
  file presence do not count as coverage.
- Ship `architecture-foundations@1.0.0` as the first complete package and keep
  the other domain manifests non-loadable until reviewed payloads exist.
- Use a canonical 32-bit FNV-1a payload checksum to detect accidental stale
  package metadata. It is not a signature or authenticity guarantee.
- Keep all loading, validation, indexing, traversal, coverage, and retrieval
  deterministic and independent of AI providers.

## Consequences

- Permanent Knowledge, Memory, and Context have explicit and enforceable
  lifecycle boundaries.
- New package sources can be added without changing repository, validation,
  indexing, or retrieval contracts.
- Package and record evolution is visible through versions, review dates,
  statuses, source claims, and authored disagreements.
- Retrieval can filter and traverse curated knowledge but does not recommend,
  reason, infer unstated edges, or verify truth.
- The published package must include emitted knowledge JSON under `dist/data`.
- Runtime validators are the admission authority. JSON Schemas are published as
  machine-readable contracts but are not executed by an external schema engine.
- Installation mutates the process-local registry; it is not durable storage.
- Package replacement is atomic within the in-memory registry. Validation also
  evaluates projected cross-package references before mutation.
- Coverage is intentionally incomplete: the starter package covers 20 of 751
  taxonomy units, while the remaining domains stay explicit work in progress.
