# Knowledge Packages

## Package Aggregate

A `KnowledgePackage` is one manifest plus three payload arrays:

```text
packages/<package-id>/
|-- manifest.json
|-- sources.json
|-- records.json
`-- relationships.json
```

This layout is a data convention. The bundled adapter reads these known files
lazily; it does not scan arbitrary directories. Production builds copy `data/`
to `dist/data/` explicitly.

The manifest fields are:

| Field | Purpose |
|---|---|
| `id`, `name`, `description` | Package identity and description |
| `version` | Numeric `major.minor.patch`; suffixes and leading zeroes are rejected |
| `dependencies` | Package IDs and supported version ranges; IDs must be unique |
| `knowledgeCount` | Declared record count |
| `relationshipCount` | Declared relationship count |
| `sourceCount` | Declared source count |
| `checksum` | FNV-1a checksum of the three payload arrays |
| `status` | `draft`, `ready`, or `deprecated` |
| `taxonomyDomains` | At least one unique taxonomy domain ID claimed by the package |
| `lastReviewedAt` | `YYYY-MM-DD` review date |

Only a manifest with status `ready` can be installed. Record status is separate
from package status.

## Current Bundled Source

`createBundledKnowledgePackageSource()` implements the source port with static
JSON imports.

| Data | Discovery | Loading |
|---|---|---|
| `architecture-foundations@1.0.0` | Returned as a ready manifest | Loadable; 20 records, 28 relationships, and 9 sources |
| 15 catalog manifests in `data/knowledge/manifests/catalog.json` | Returned as draft `0.1.0` manifests | Not loadable; no package payload is wired |

Discovery therefore means "manifest metadata is known," not "a payload can be
loaded or installed." The loader returns defensive clones and throws
`Knowledge package '<id>' was not found.` when the source cannot load an ID.

The source also returns the taxonomy, work queue, and six JSON Schemas. These
objects are cloned at the source and loader boundaries.

The installer binds the requested package ID to the loaded manifest ID and
requires the loaded manifest to equal its discovered metadata under canonical
object-key ordering. Aliases, undiscovered packages, and load/discovery metadata
drift are rejected before progress or registry mutation.

## Installation Sequence

Within the Brain, `Learning.installPackage()` delegates to the package installer.
The implementation is synchronous and follows this order:

```text
load package
    |
    v
read existing installed manifest
    |
    v
validate JSON shape, catalog, package, and projected state
    | invalid
    +---------------------> return errors with no progress events
    |
    | valid
    v
emit completed validation progress events
    |
    v
build and verify replacement registry maps
    |
    v
atomically replace registry maps
    |
    v
rebuild text and relationship indexes from installed data
    |
    v
emit integrity, registry-update, and ready progress labels
```

The admission pipeline performs these checks:

1. Reject malformed top-level JSON and non-object payload entries.
2. Validate manifest fields, status, version, supported version ranges, counts, checksum shape, date, unique dependency IDs, and non-empty unique taxonomy domains.
3. Validate discovered manifests, their dependency graph, and empty-package checksum metadata.
4. Validate the taxonomy and work-queue catalog during Brain initialization.
5. Require manifest taxonomy domains to be owned by that package and every record taxonomy ID to belong to a claimed domain.
6. Require manifest status `ready`.
7. Require each direct dependency to be installed at a satisfying version and reject an upgrade that would violate an installed dependent's range.
8. Compare declared payload counts with array lengths and detect duplicate record, relationship, and source IDs.
9. Require an upgrade manifest version to be newer than the installed version.
10. Validate source conflicts, package source ownership, unique authors, publication-date shape, absolute URL shape, organization, and other source fields.
11. Validate record ownership, duplicate IDs, fields, unique base and profile arrays, unique source IDs and claims, status rules, taxonomy, and source references.
12. Validate relationship ownership, types, projected endpoints, self-reference, explanation, strength, and required unique evidence source IDs.
13. Reject removal of records, sources, relationships, or record indexes still required by another installed package.
14. Validate record-to-relationship and relationship-to-record indexing, then recalculate and compare the package checksum.

All validation issues are accumulated and returned as
`<code> at <path>: <message>`. A validation failure occurs before registry
mutation, reports zero installed records and relationships, and returns an empty
progress array. The progress callback receives no events for a load or combined
validation failure.

The five validation progress labels are not separate validator calls. On a
successful installation they are emitted in stage order only after the combined
validator has passed, and summarize the categories of completed validation.
Progress callbacks are observers; an exception from a callback is isolated and
cannot interrupt registry or index updates.

## Dependencies

Installation never installs dependencies recursively. A dependency must both:

- Have a manifest in the discovered manifest graph.
- Already exist in the repository at a supported version.

Supported range forms are `*`, exact `major.minor.patch`, `>=major.minor.patch`,
and `^major.minor.patch`. Caret ranges follow the SemVer compatibility boundary:
the same major version when major is positive, the same minor version for
`^0.minor.patch` when minor is positive, and the exact patch for `^0.0.patch`.
Prerelease/build syntax and compound npm ranges are intentionally unsupported.

Before upgrading a package, validation also checks every installed manifest that
depends on it. The upgrade is rejected if the proposed version would no longer
satisfy an installed dependent's range.

The manifest JSON Schema uses `uniqueItems` for dependencies, which compares
complete objects. It cannot independently enforce dependency ID uniqueness when
two entries have the same ID but different version ranges. The runtime manifest
validator closes that gap by comparing dependency IDs directly.

## Duplicate and Ownership Rules

Record IDs are global. An incoming record may replace an existing record only
when both belong to the same package and the package itself is a valid upgrade.
Relationship and source IDs are also checked for conflicts. The repository
tracks the owning package for each relationship and a set of owning packages
for each source. This ownership is registry metadata, not an authored field in
the relationship or source JSON.

Identical source metadata may be shared by packages when each package includes
that source in its own payload. Every record claim and relationship evidence
reference must resolve within the package's source array; packages cannot rely
on an incidental source installed by another package. Conflicting metadata is
rejected while another package owns the source. A package upgrade may change
source metadata only when no other package owns that source ID.

Each incoming record's `packageId` must match the manifest. Every
`relationshipId` listed by an incoming record must exist in the incoming package.
Every incoming relationship endpoint that is also an incoming record must list
that relationship ID.

## Registry Installation and Upgrades

The manifest version controls package upgrades. Installing the same or an older
version fails with `PACKAGE_VERSION_NOT_NEWER`; individual record versions are
validated for syntax but are not independently compared.

For a valid upgrade, the in-memory registry:

1. Clones the current record, relationship, source, ownership, and manifest maps.
2. Removes records and relationships owned by the package from the candidate maps.
3. Removes that package from source ownership and deletes sources with no remaining owner.
4. Adds incoming sources, records, relationships, ownership, and the manifest to the candidate maps.
5. Verifies every candidate record source, relationship endpoint, and relationship evidence source.
6. Replaces the live maps only after the candidate state is valid.

This is full package replacement, not a record-level merge. Relationships owned
by other packages survive when their endpoint IDs remain present. An upgrade
that removes an endpoint used by another package is rejected before mutation.
A relationship omitted by its owning package is removed. A source omitted by
one owner remains only while another package explicitly owns the same source.

After the atomic registry replacement, both indexes are rebuilt from all
registry records and relationships. The registry itself verifies projected
record source references, relationship endpoints, and relationship evidence
before committing its candidate maps.

The `registry-update` progress stage is a completion label. The manifest was
already stored by `repository.installPackage()`.

## Progress Work Units

Progress is derived from payload counts and completed stages, not timers or
invented elapsed percentages.

No work units are reported until the entire combined validator succeeds. After
that point, the validation stages account for the completed validation work and
installation continues with registry and index work.

```text
totalUnits = 6 + sourceCount + (recordCount * 3) + (relationshipCount * 2)
percentage = floor(completedUnits / totalUnits * 100)
```

| Stage | Added work units |
|---|---:|
| `manifest-validation` | 1 |
| `dependency-validation` | 1 |
| `record-validation` | source count + record count |
| `relationship-validation` | relationship count |
| `duplicate-detection` | 1 |
| `record-installation` | record count |
| `relationship-installation` | relationship count |
| `indexing` | record count |
| `integrity-check` | 1 |
| `registry-update` | 1 |
| `ready` | 1 |

For `architecture-foundations`, the total is
`6 + 9 + (20 * 3) + (28 * 2) = 131` work units. One event is emitted per stage;
the event may account for multiple item-based units. Successful installation
finishes at exactly 131 of 131 and 100 percent.

## Checksum

`calculateKnowledgePackageChecksum()` canonicalizes this payload:

```json
{
  "sources": [],
  "records": [],
  "relationships": []
}
```

Actual arrays replace the empty examples. Object keys are recursively sorted;
array order is preserved. The manifest is excluded so its checksum field does
not hash itself. The canonical string is hashed with 32-bit FNV-1a and formatted
as `fnv1a32:<8 lowercase hex characters>`.

The checksum detects accidental payload changes and stale manifest metadata. It
is non-cryptographic: 32-bit FNV-1a is collision-prone and supplies no
authenticity, tamper resistance, signature, or trust guarantee. It must not be
used as proof that package content is safe or authoritative.

The JSON Schema and runtime manifest validator both require the
`fnv1a32:<8 lowercase hex characters>` shape. Package validation additionally
recalculates the payload checksum and requires exact equality.

## Deprecated Data

A package manifest marked `deprecated` cannot be installed because installation
requires `ready`. A record marked `deprecated` can exist in a ready package.
Deprecated records remain stored, can be read by exact ID, can be explicitly
searched, participate in coverage, and can be returned by relationship
traversal. Default Knowledge search omits them.

## Adding a Bundled Package

There is no package-authoring or dynamic installation CLI. Adding a bundled
package currently requires code and data changes:

1. Add or update the package's taxonomy domain and concrete units in `data/knowledge/catalog/taxonomy.json`.
2. Author `sources.json`, `records.json`, and `relationships.json` in the canonical shapes.
3. Ensure record `packageId`, taxonomy IDs, source claims, endpoints, and `relationshipIds` are internally consistent.
4. Create `manifest.json` with exact counts, a strictly newer or initial version, reviewed date, dependencies, and status `ready` only after editorial review.
5. Calculate the checksum with `calculateKnowledgePackageChecksum()` over sources, records, and relationships, then place it in the manifest.
6. Add a loadable package mapping or branch in `bundled-package-source.ts`.
7. Return the loadable manifest from discovery exactly once. Remove a same-ID draft entry from `manifests/catalog.json` to avoid `DUPLICATE_PACKAGE_MANIFEST`.
8. Update `work-queue.json` to reflect remaining concrete taxonomy units. The work queue does not itself change coverage.
9. Exercise discovery, loading, validation, installation, exact and text search, relationship traversal, upgrade behavior, checksum rejection, and coverage.

An alternate source can implement `KnowledgePackageSource` without changing the
bundled adapter. The same loader, validator, installer, repository, and index
contracts then apply.
