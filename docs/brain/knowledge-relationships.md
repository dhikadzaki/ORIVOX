# Knowledge Relationships

## Model

A relationship is an explicit directed edge between two knowledge records:

```text
[source record] -- relationship type --> [target record]
```

For example, the foundation corpus contains:

```text
separation-of-concerns -- supports --> modularity
```

Direction is data, not grammar inference. The implementation does not assume
that `supports`, `related_to`, or any other type is symmetric.

## Canonical Fields

| Field | Type | Meaning |
|---|---|---|
| `id` | non-empty string | Globally checked relationship identity |
| `sourceId` | record ID | Directed edge origin |
| `type` | relationship type | Edge semantics |
| `targetId` | record ID | Directed edge destination |
| `explanation` | non-empty string | Why the relationship is asserted |
| `strength` | `weak`, `moderate`, or `strong` | Authored confidence or materiality |
| `evidenceReferences` | non-empty unique source ID[] | Sources supporting the edge explanation |

Supported types are:

| Type | Type |
|---|---|
| `requires` | `supports` |
| `improves` | `reduces` |
| `conflicts_with` | `alternative_to` |
| `often_used_with` | `specialization_of` |
| `part_of` | `applies_to` |
| `mitigates` | `introduces_risk` |
| `impacts` | `constrained_by` |
| `implemented_by` | `related_to` |

The type controls filtering only. No type-specific transitivity, inverse edge,
conflict resolution, or strength calculation is implemented.

## Validation and Record Indexing

During package admission:

- Both endpoints must exist among incoming plus already installed records.
- Source and target cannot be the same record.
- Type and strength must be supported values.
- Explanation must be non-empty.
- At least one evidence source ID is required, IDs must be unique, and every ID must exist among incoming plus installed sources.
- Duplicate relationship IDs inside the package are rejected.
- A conflicting installed relationship ID is rejected except for the package-upgrade case recognized by the validator.

Records provide a second index through `relationshipIds`:

- Every relationship ID listed by an incoming record must exist in the incoming package.
- Every incoming endpoint record must list the incoming relationship ID.
- An endpoint that belongs to an already installed package is not rewritten to add the new relationship ID.

The registry owns canonical relationship objects. `relationshipIds` are
validated cross-references in record data; traversal uses the separate rebuilt
relationship index rather than reading those arrays.

## Cross-Package Edges and Upgrades

A relationship may target an already installed record, which permits
cross-package edges. A declared dependency can require the target package to be
present before installation, but the relationship validator does not require a
corresponding dependency declaration.

The registry records an internal package owner for every relationship. Package
upgrades remove and replace only relationships owned by that package. An edge
owned by another package survives when both endpoint IDs remain present. An
upgrade that would remove an endpoint used by an externally owned edge is
rejected before registry mutation.

Relationship ownership is not inferred from either endpoint. This permits a
package with no records of its own to contribute an edge between records from
installed dependencies and later remove that edge through a package upgrade.

## Traversal

`RelationshipIndex.rebuild(records, relationships)` stores defensive snapshots.
The package installer rebuilds it after each registry mutation and before the
final integrity result.

`traverse(query)` accepts:

| Query field | Behavior |
|---|---|
| `recordId` | Starting record ID |
| `types` | Optional allow-list of relationship types |
| `direction` | `outgoing`, `incoming`, or `both`; default `outgoing` |
| `depth` | Breadth-first depth, clamped to 1 through 5; default 1 |

For an outgoing edge, traversal returns the target record. For an incoming edge,
it returns the source record. `both` evaluates both cases at every visited
record.

Traversal is breadth-first. It tracks visited record IDs to avoid expanding a
record repeatedly and visited relationship IDs to avoid returning the same edge
twice. Results are sorted by ascending depth, then relationship ID. Every result
contains a defensive copy of the relationship, the related record, and a
one-based depth.

A missing start ID yields no results. Missing related records are skipped. The
index does not filter record status, so deprecated records and edges touching
them can be returned. Depth does not mean semantic inference; it only follows
stored edges.

## Retrieval Boundary

`Knowledge.traverseRelationships()` and `Retrieval.traverseKnowledge()` expose
the same traversal. Traversal returns evidence for reasoning but makes no
architecture decision and derives no new record or relationship.
