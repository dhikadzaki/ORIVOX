# Knowledge Indexing

## Purpose

The knowledge indexes provide deterministic read access to installed records
and authored relationships. They are derived snapshots, not canonical storage.
The permanent registry owns the canonical process-local data and rebuilds both
indexes after every successful package installation or upgrade.

Indexing does not infer meaning, create relationships, recommend architecture,
or call an AI provider.

## Record Index

`KnowledgeIndex` stores a defensive clone of all installed records. `search()`
supports these filters:

| Filter | Behavior |
|---|---|
| `id` | Exact record ID match |
| `types` | Any requested knowledge type |
| `tags` | Every requested tag must be present |
| `packageIds` | Any requested package owner |
| `statuses` | Any requested record status |
| `limit` | Clamped from 1 through 100; defaults to 20 |

`Knowledge.search()` supplies `verified`, `needs-review`, `disputed`, and
`draft` when no status filter is given. Deprecated records therefore remain
installed but are excluded from default search. Exact repository lookup and an
explicit `statuses: ['deprecated']` query can still return them.

## Text Scoring

Text search lowercases the query, replaces punctuation other than hyphens,
splits on whitespace and hyphens, removes duplicate terms, and ignores terms of
two characters or fewer. Each matching query term contributes this weight:

| Record field | Points |
|---|---:|
| `name` | 12 |
| `id` | 10 |
| `tags` | 8 |
| `summary` | 6 |
| `taxonomyIds` | 5 |
| `description` | 3 |
| Combined contexts, forces, benefits, liabilities, risks, and contraindications | 2 |

An exact ID query starts at 100 points. Results with text terms must have a
positive score. Filter-only searches receive a score of 1. Results sort by
descending score and then ascending record ID, making repeated queries stable.
Each result also reports the sorted fields that matched.

This is weighted substring retrieval, not semantic similarity. It has no
stemming, synonym expansion, embeddings, language model, or truth assessment.

## Relationship Index

`RelationshipIndex` stores defensive snapshots of records and relationships.
Traversal is breadth-first and supports outgoing, incoming, or both directions,
an optional relationship-type allow-list, and depth clamped from 1 through 5.
Visited record and relationship IDs prevent repeated expansion. Results sort by
depth and relationship ID.

Traversal follows only authored edges. It does not assume symmetry, derive
inverse edges, apply transitivity, or filter deprecated records.

## Retrieval Integration

`Retrieval.searchKnowledge()` exposes record-index results without changing
their weighted score. `Retrieval.traverseKnowledge()` exposes relationship
traversal unchanged.

The broader legacy `Retrieval.search(request)` combines verified package
records, legacy static catalogs, and Memory. Because those sources use different
internal search algorithms, it normalizes each combined item's `relevance` to
the count of matched query terms before sorting. This keeps the downstream
Reasoning confidence calculation on its established small integer scale rather
than treating weighted package-index points as confidence.

## Rebuild and Consistency

Package admission validates projected records, sources, relationships, package
ownership, and dependencies before registry mutation. The registry then commits
candidate maps atomically, and the installer rebuilds both derived indexes from
the resulting full registry snapshot. Failed admission produces no index
change.
