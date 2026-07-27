# Knowledge Coverage

## Current Snapshot

The current taxonomy version is `1.1.0`. It defines 751 concrete units across 16
domains. Installed `architecture-foundations` records cover 20 unique units.
The global result is `20 / 751 = 2.66%`, rounded by the implementation to **3%**.

| Domain | Defined | Covered | Rounded coverage | Status |
|---|---:|---:|---:|---|
| `architecture-foundations` | 20 | 20 | 100% | `verified` |
| `architecture-styles` | 24 | 0 | 0% | `not-started` |
| `design-patterns` | 85 | 0 | 0% | `not-started` |
| `quality-attributes` | 26 | 0 | 0% | `not-started` |
| `distributed-systems` | 51 | 0 | 0% | `not-started` |
| `data-architecture` | 55 | 0 | 0% | `not-started` |
| `api-integration-architecture` | 54 | 0 | 0% | `not-started` |
| `security-architecture` | 60 | 0 | 0% | `not-started` |
| `cloud-architecture` | 67 | 0 | 0% | `not-started` |
| `devops-architecture` | 52 | 0 | 0% | `not-started` |
| `observability` | 52 | 0 | 0% | `not-started` |
| `architecture-documentation` | 38 | 0 | 0% | `not-started` |
| `domain-driven-design` | 38 | 0 | 0% | `not-started` |
| `architecture-governance` | 38 | 0 | 0% | `not-started` |
| `technology-catalog` | 50 | 0 | 0% | `not-started` |
| `domain-knowledge` | 41 | 0 | 0% | `not-started` |
| **Global** | **751** | **20** | **3%** | No global status field |

All 20 foundation records are currently `verified`. The other 15 domains have
draft manifest metadata and work-queue entries, but no loadable package payload
or installed records.

## How Coverage Is Calculated

Coverage is derived from taxonomy units, not file presence, manifest counts, or
work-queue labels.

For each domain, `CoverageTracker`:

1. Builds a set of IDs from that domain's `units` array.
2. Selects installed records having at least one `taxonomyId` in that set.
3. Counts unique matching unit IDs across those records.
4. Rounds `coveredUnits / definedUnits * 100` with `Math.round()`.
5. Counts the statuses of all selected records.

The global percentage uses the same rounding over summed defined and covered
units. A record can cover more than one unit, but a unit is counted once. A
domain ID in `taxonomyIds` is accepted by validation but does not count as a
covered unit.

Coverage is structural. A mapped draft, disputed, needs-review, or deprecated
record still covers its taxonomy unit. Coverage percentage alone therefore does
not imply verification, sufficient depth, current evidence, or correctness.

## Domain Status

The report assigns status in this order:

| Condition | Status |
|---|---|
| No covered units | `not-started` |
| Every selected record is deprecated | `deprecated` |
| Any selected record is `needs-review` or `disputed` | `needs-review` |
| Every unit is covered and every selected record is verified | `verified` |
| Any other non-empty coverage | `in-progress` |

Draft records do not by themselves produce `needs-review`; they result in
`in-progress` unless another condition applies. `generatedAt` is the date the
report is requested, not the taxonomy or package review date.

## Work Queue

`data/knowledge/catalog/work-queue.json` is version `1.1.0` and names the actual
remaining taxonomy unit IDs for the 15 unfinished packages. Its statuses are
planning metadata. `CoverageTracker` does not read the work queue.

This keeps two concerns separate:

- Taxonomy units are the measurable coverage denominator.
- Work-queue unit IDs are concrete authoring work, not estimated percentages.

Package-install progress uses a different set of real work units based on
source, record, relationship, indexing, and fixed completion counts. See
`knowledge-packages.md`.

## Completeness Boundary

Comprehensive coverage means coverage of all units defined by the current
taxonomy. It does not mean absolute or permanent completeness. Taxonomy domains
can evolve, new concepts can be added, and covered records can still require
deeper evidence, review, dispute handling, or deprecation.

The global corpus remains in progress. Only 20 of 751 currently defined units
are covered, even though `architecture-foundations` itself is 20 of 20 verified.
