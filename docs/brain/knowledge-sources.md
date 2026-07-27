# Knowledge Sources

## Purpose

Sources provide stable, reusable bibliography metadata for record claims and
relationship evidence. Metadata is stored once in a package's `sources.json`;
records and relationships refer to source IDs rather than copying citations.

The current `architecture-foundations` package contains 9 sources spanning
standards, books, and papers. Source URLs are never fetched by the knowledge
module.

## Canonical Source

| Field | Required | Meaning |
|---|---:|---|
| `id` | yes | Stable source identity |
| `title` | yes | Publication or resource title |
| `authors` | yes | At least one unique, non-empty author or institutional author |
| `organization` | no | Publisher, standards body, journal, or owner |
| `sourceType` | yes | Controlled source category |
| `publicationDate` | no | Publication year, year-month, or full date |
| `url` | conditional | Absolute locator URL |
| `identifier` | conditional | DOI, ISBN, standard number, or another stable identifier |
| `reviewedAt` | yes | `YYYY-MM-DD` date on which the source metadata was reviewed |

At runtime at least one of `url` or `identifier` is required. Supported source
types are `standard`, `book`, `paper`, `specification`,
`official-documentation`, and `architecture-organization`.

Runtime validation also rejects duplicate authors, requires `publicationDate`
to use `YYYY`, `YYYY-MM`, or `YYYY-MM-DD` when present, and requires `url` to be
an absolute URL when present. A provided `organization` must be non-empty. Both
runtime validation and JSON Schema require at least one of `url` or `identifier`.

`reviewedAt` records review activity. It does not by itself verify every claim
or establish continuing authority.

## Normalization

Normalization in Phase 3.5 is a data-authoring convention, not an automated
normalization service:

1. A bibliography item is authored as one canonical source object with a stable ID.
2. Locator and publication metadata are recorded in that object.
3. Record claims refer to the source ID.
4. Relationship evidence refers to the same source ID.

There is no runtime DOI/ISBN lookup, title matching, URL canonicalization,
document download, quotation extraction, or bibliographic deduplication. IDs and
metadata are supplied by package authors.

## Record Claim References

Each record source reference has this shape:

```json
{
  "sourceId": "bass-clements-kazman-2021",
  "supportedClaims": [
    "Architecture choices affect the quality attributes a system can achieve."
  ]
}
```

`supportedClaims` are explicit free-text statements explaining what the source
supports in that record. Runtime validation requires at least one non-empty
claim for every reference, requires the source ID to exist, and requires source
references to be unique by `sourceId`. Claim strings must also be unique inside
each `supportedClaims` array.

A verified record must contain at least one such reference. The implementation
does not compare claim text with the source, require page or section locators,
resolve disagreements, or assess whether the claim is correct. Runtime and JSON
Schema require a source only for verified records; other statuses may have an
empty `sources` array.

## Relationship Evidence

Relationships use `evidenceReferences: string[]`, not claim objects. Each value
is a source ID supporting the relationship's authored explanation. Runtime and
JSON Schema require at least one unique evidence source ID. Runtime also requires
every referenced source to exist.

## Registry Identity and Conflicts

The in-memory source registry is keyed by source ID.

- Every package must include the metadata for every source ID referenced by its records or relationships.
- The same ID and identical metadata can be owned by multiple packages.
- Conflicting metadata is rejected while another package owns the ID.
- An upgrade can replace metadata owned only by that package.
- Repository reads return defensive copies.
- Omitting a source removes that package's ownership; the source is deleted when no package owner remains.

Source ownership is explicit internal registry metadata derived from the
installing package payload. It is not inferred from a relationship endpoint and
is not added to the authored source schema.

Shared metadata comparison uses canonical object-key ordering. Equivalent JSON
objects remain identical even when their property order differs; array order
remains significant.

## Verification Boundary

Source validation verifies shape, locator presence, IDs, and reference
integrity. It does not perform fact checking. Record status is authored in the
package, and the validator never promotes a status.

The source and claim pipeline is fully local and LLM-independent. An LLM output
must not be used to mark a record verified automatically. Reviewed source
selection, claim attribution, disagreement recording, and status assignment
remain explicit package-authoring actions.
