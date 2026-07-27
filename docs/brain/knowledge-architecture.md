# Knowledge Architecture

## Purpose

Knowledge is ORIVOX's read-only view of curated, reusable software architecture
information. Phase 3.5 adds normalized records, sources, relationships, package
metadata, taxonomy coverage, and deterministic retrieval to the earlier static
architecture catalogs.

"Permanent" describes the intended lifecycle of the authored corpus relative to
Memory and Context. The source JSON is durable project data, but the installed
registry is process-local and in memory. A standalone `createBrainRegistry()`
call creates a new registry and installs the bundled
`architecture-foundations` package. The CLI composition root creates one lazy
Brain runtime and shares it with startup patrol and commands. There is no
database or write-through persistence in this implementation.

Knowledge is:

- Curated data with explicit status, version, taxonomy, evidence, and package
  ownership.
- A deterministic read API over a repository and derived indexes.
- Independent of any LLM or external provider.
- Updated through validated package installation, not through the read facade.

Knowledge is not:

- Project state, conversation history, or temporary request context.
- A reasoner, recommender, decision maker, or truth-inference engine.
- A web crawler, document parser, embedding store, or semantic vector index.
- A path for an LLM response or Learning candidate to become verified knowledge.
- A persistent runtime database.

Package validation establishes structural consistency and evidence references.
It does not establish that a claim is true.

## Knowledge, Memory, and Context

| Concern | Knowledge | Memory | Context |
|---|---|---|---|
| Intended content | Reusable curated architecture material | Candidate, project, history, decision, domain, architecture, or technology entries | Current request and project values |
| Shape | Typed records, sources, relationships, manifests, and taxonomy | `MemoryEntry` with category, content, tags, and creation time | Arbitrary key/value pairs |
| Mutation | No mutation on the `Knowledge` interface | `store()` and `clear()` | `set()` and `clear()` |
| Runtime storage | In-memory package registry backed by authored JSON | In-memory map | In-memory map |
| Admission | Package validators and installer | Direct store, or exact-duplicate checks through Learning | Direct assignment |
| Evidence and status | Explicit source references and record status | None | None |
| Reset behavior | Recreated with a Brain registry | Cleared by `Cortex.reset()` | Cleared by `Cortex.reset()` |

Learning proposals remain Memory entries. They do not alter Knowledge. See
`learning-flow.md`.

## Runtime Composition

```text
data/knowledge/*.json
        |
        v
BundledKnowledgePackageSource  implements  KnowledgePackageSource
        |
        v
KnowledgeLoader --> KnowledgePackageValidator --> PackageInstaller
                                                /       |        \
                                               v        v         v
                                      Mutable registry  text     relationship
                                                        index    index
                                               |
                                               v
                                      CoverageTracker

Learning.installPackage() --------------------> PackageInstaller

Knowledge read facade ------------------------> registry + indexes + coverage
Retrieval ------------------------------------> Knowledge + Memory
```

The Brain registry wires these objects, gives the installer to Learning, and
validates the taxonomy and work queue before installing
`architecture-foundations` and exposing Retrieval. Initialization throws if
catalog validation or package installation fails.

The `Knowledge` facade also preserves the earlier Phase 3 static catalogs from
`src/core/architecture/`. Therefore its API has two distinct data surfaces:

| Surface | Methods | Source |
|---|---|---|
| Legacy catalogs | `getPrinciples()`, `getPatterns()`, `getStyles()`, `getStandards()`, `getQualityAttributes()`, `getTechnologies()` | Static architecture registries |
| Phase 3.5 corpus | `getRecordById()`, `search()`, `traverseRelationships()`, `getInstalledPackages()`, `getCoverage()`, `getTaxonomy()` | Installed knowledge packages |

Installing a package changes only the Phase 3.5 corpus. It does not add entries
to the legacy catalog methods. A bare `createKnowledge()` has an empty Phase 3.5
repository and taxonomy; `createBrainRegistry()` supplies and installs the
bundled corpus.

## Boundaries

| Boundary | Responsibility | Does not do |
|---|---|---|
| `domain/` | Type contracts for records, packages, taxonomy, coverage, queries, progress, and validation results | I/O, storage, validation, or indexing |
| `ports/KnowledgePackageSource` | Abstract package discovery, loading, taxonomy, work queue, and schema access | Decide how packages are stored |
| `ports/KnowledgeRepository` | Read records, relationships, sources, package ownership metadata, and installed manifests | Expose map internals or package loading |
| `ports/MutableKnowledgeRepository` | Add package replacement through `installPackage()` | Validate or rebuild indexes |
| `services/KnowledgeLoader` | Clone source output and turn a missing package into an error | Discover files dynamically or validate payloads |
| `services/PackageInstaller` | Coordinate load, validation, registry mutation, index rebuild, integrity check, and progress | Author records or verify claims |
| `services/CoverageTracker` | Derive coverage from taxonomy-unit mappings | Use work-queue state as coverage |
| `validation/` | Validate manifests, taxonomy and work queues, dependencies, records, sources, relationships, duplicates, counts, versions, and checksum | Execute the JSON Schemas or assess truth |
| `registry/` | Implement the mutable repository with defensive copies | Persist to disk or rebuild derived indexes |
| `indexing/` | Hold and search a cloned record snapshot | Own canonical records |
| `relationships/` | Hold and traverse cloned record and relationship snapshots | Infer unstated relationships |
| `packages/` | Implement lazy reads for the known bundled JSON layout | Scan arbitrary directories |
| `knowledge.ts` | Present the read-only Brain module API | Install, reason, decide, or mutate |

The barrel `src/core/brain/knowledge/index.ts` exports these components publicly.
The boundaries are dependency and responsibility boundaries, not package-private
TypeScript enforcement.

The package validators under `src/core/brain/knowledge/validation/` are distinct
from the Brain reasoning-validation module at `src/core/brain/validation/`.

The mutable registry applies upgrades through candidate maps. It tracks one
owner per relationship and one or more owners per source, validates projected
references, and swaps the live maps only when the replacement is internally
consistent.

## Retrieval

See `knowledge-indexing.md` for the complete record-scoring, filter, traversal,
rebuild, and combined-relevance behavior.

### Exact retrieval

`getRecordById(id)` reads the repository directly and returns a defensive copy.
It can return a deprecated record. `search({ id })` instead goes through the
index, gives an exact ID match 100 base points, and still applies all supplied or
default filters.

### Filter retrieval

`search()` supports `id`, `types`, `tags`, `packageIds`, `statuses`, and `limit`.
Type, package, and status arrays use any-member matching. Every requested tag
must be present. Query tags are lowercased, but stored tags are not normalized by
the validator. Current package data uses lowercase tags.

The default limit is 20 and is clamped to 1 through 100. If statuses are omitted,
Knowledge supplies `verified`, `needs-review`, `disputed`, and `draft`.
`deprecated` is excluded by default but can be requested explicitly.

### Text retrieval

Text search is deterministic substring scoring, not semantic search. Query and
record text use NFKC normalization and Unicode letter, mark, and number tokens.
Duplicate tokens are removed. ASCII tokens of two characters or fewer are
ignored, while short non-ASCII terms remain searchable.

| Indexed field | Points per matching token |
|---|---:|
| `name` | 12 |
| `id` | 10 |
| `tags` | 8 |
| `summary` | 6 |
| `taxonomyIds` | 5 |
| `description` | 3 |
| Combined contexts, forces, benefits, liabilities, risks, and contraindications | 2 |

Only results with a positive text score are returned. With no usable text tokens,
filtered records receive a minimum score of 1. Results sort by descending score,
then ascending record ID, and include sorted `matchedFields`.

`Retrieval.searchKnowledge()` delegates to this API. The broader
`Retrieval.search(request)` deliberately requests only verified package records,
then combines them with legacy catalogs and Memory.

## Version Layers

The versions represent different things:

| Version | Current value | Meaning |
|---|---:|---|
| `KNOWLEDGE_VERSION` | `1.0.0` | `Knowledge` facade implementation version |
| Taxonomy | `1.1.0` | Coverage-domain and unit definition version |
| `architecture-foundations` package | `1.0.0` | Independently upgradeable package version |
| Individual foundation records | `1.0.0` | Per-record authored version |

## LLM Independence

The knowledge module imports no AI provider and makes no network calls. Loading,
validation, checksums, indexing, traversal, and coverage are local deterministic
operations. Source URLs are identifiers only and are never fetched.

No implementation path automatically changes a record to `verified`. An LLM may
later consume retrieved records as a replaceable reasoning mechanism, but it may
not install itself as evidence, promote Memory, or verify a record. Verification
must be represented in reviewed package data and pass package admission checks.
