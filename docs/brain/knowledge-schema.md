# Knowledge Schema

## Contracts and Enforcement

TypeScript contracts live in `src/core/brain/knowledge/domain/`. JSON Schema
Draft 2020-12 documents are under `data/knowledge/schemas/` and are exposed by
`KnowledgeLoader.getSchemas()`.

The installer does not execute those JSON Schemas. It calls the hand-written
validators under `src/core/brain/knowledge/validation/`. Current bundled data
conforms to both. Runtime behavior is summarized below, with the remaining
enforcement differences listed at the end of this document.

## Knowledge Record

Every `KnowledgeRecord` has these base fields. The three conditional fields are
the only optional TypeScript fields.

| Field | Type | Runtime meaning and checks |
|---|---|---|
| `id` | string | Required, non-empty, globally unique against records owned by other installed packages |
| `type` | `KnowledgeType` | Required supported record category |
| `name` | string | Required, non-empty display name |
| `summary` | string | Required, non-empty concise statement |
| `description` | string | Required, non-empty detailed statement |
| `status` | `KnowledgeStatus` | Authored lifecycle and confidence status |
| `version` | string | Runtime requires numeric `major.minor.patch` |
| `packageId` | string | Must equal the containing manifest ID |
| `taxonomyIds` | string[] | At least one; every ID must be a known taxonomy domain or unit |
| `tags` | string[] | Retrieval labels; current data uses lowercase values |
| `contexts` | string[] | Situations in which the knowledge applies |
| `forces` | string[] | Pressures and competing concerns |
| `benefits` | string[] | Expected advantages |
| `liabilities` | string[] | Costs and drawbacks |
| `risks` | string[] | Failure modes or uncertain adverse outcomes |
| `contraindications` | string[] | Conditions under which the record should not be applied |
| `alternatives` | string[] | Other approaches to consider |
| `qualityAttributes` | string[] | Quality concerns affected by the record |
| `qualityAttributeScenarios` | optional scenario[] | Required at runtime for `quality-attribute` records |
| `technologyProfile` | optional profile | Required at runtime for `technology` records |
| `domainProfile` | optional profile | Required at runtime for `domain-knowledge` records |
| `relationshipIds` | string[] | IDs of package relationships indexed by this record |
| `sources` | source reference[] | Source IDs and the claims each source supports |
| `disagreements` | string[] | Known disputes or interpretation differences |
| `lastReviewedAt` | `YYYY-MM-DD` | Authored review date |

All base string-array fields must contain non-empty, unique strings. Most may be
empty; `taxonomyIds` must contain at least one item. Record source references
must use unique `sourceId` values. Each reference requires at least one
non-empty supported claim, and supported claims must be unique within the
reference.

`taxonomyIds` may contain the domain ID as well as unit IDs. The package validator
accepts both, but coverage counts only IDs present in a domain's `units` array.

## Record Types

The supported `KnowledgeType` values are:

| Type | Intended record class |
|---|---|
| `architecture-foundation` | Foundational architecture concept |
| `architecture-style` | Recognizable system organization style |
| `design-pattern` | Reusable design or architecture pattern |
| `quality-attribute` | Measurable or observable quality concern |
| `distributed-systems-concept` | Distributed-systems concept |
| `data-architecture-concept` | Data architecture concept |
| `api-integration-concept` | API or integration concept |
| `security-architecture-concept` | Security architecture concept |
| `cloud-infrastructure-concept` | Cloud or infrastructure concept |
| `devops-delivery-concept` | DevOps or delivery concept |
| `observability-concept` | Observability or operations concept |
| `architecture-documentation` | Architecture documentation concept |
| `domain-driven-design-concept` | Domain-driven design concept |
| `architecture-governance` | Evaluation or governance concept |
| `technology` | Concrete technology knowledge |
| `domain-knowledge` | Architecture-relevant business-domain knowledge |

## Record Status

| Status | Runtime behavior |
|---|---|
| `draft` | Installable in a ready package; included in default Knowledge search |
| `needs-review` | Installable; included in default search; makes domain coverage status `needs-review` |
| `disputed` | Requires at least one `disagreements` entry; included in default search; makes domain coverage status `needs-review` |
| `deprecated` | Installable but excluded from default Knowledge search; still available by exact repository lookup, explicit status search, and relationship traversal |
| `verified` | Requires at least one record source reference; included in default search |

Statuses are supplied by package data. There is no status-transition or automatic
verification service.

## Quality Attribute Scenario

A `quality-attribute` record must carry at least one scenario. The canonical
scenario has six non-empty strings:

| Field | Meaning |
|---|---|
| `source` | Actor or condition that produces the stimulus |
| `stimulus` | Event applied to the system |
| `environment` | Relevant operating condition |
| `artifact` | System element affected |
| `response` | Expected system behavior |
| `responseMeasure` | Observable or measurable acceptance criterion |

TypeScript and JSON Schema define all six fields, and both the schema condition
and runtime validator require the scenario array for a `quality-attribute`
record. Runtime requires at least one scenario and explicitly validates all six
required fields. If the optional scenario field appears on another record type,
its array and scenario objects must still conform to the same schema.

## Technology Profile

A `technology` record must carry `technologyProfile`.

| Field | Type or allowed values |
|---|---|
| `category` | non-empty string |
| `capabilities` | string[] |
| `strengths` | string[] |
| `limitations` | string[] |
| `commonUseCases` | string[] |
| `operationalComplexity` | `low`, `medium`, or `high` |
| `scalingModel` | non-empty string |
| `consistencyModel` | non-empty string |
| `deploymentModel` | non-empty string |
| `licensingCategory` | non-empty string |
| `maturity` | `emerging`, `established`, `mature`, or `declining` |
| `ecosystem` | string[] |
| `integrationRelationships` | string[] |
| `incompatibleAssumptions` | string[] |

The profile is descriptive data. The implementation does not benchmark a
technology or derive these values automatically.

TypeScript and JSON Schema define every field and conditionally require the
profile for a `technology` record. Runtime also requires the profile and
explicitly checks every named technology field, so an omitted named field is
rejected. Every technology-profile string array requires unique values. A
profile supplied on another record type is still validated rather than ignored.

## Domain Profile

A `domain-knowledge` record must carry `domainProfile` with these canonical
arrays:

| Field | Content |
|---|---|
| `businessConcepts` | Domain vocabulary and concepts |
| `commonWorkflows` | Recurrent business workflows |
| `typicalActors` | People, roles, and systems involved |
| `criticalData` | Material domain data |
| `qualityAttributePriorities` | Typical quality drivers |
| `typicalIntegrations` | Common external interactions |
| `commonRisks` | Architecture-relevant domain risks |
| `regulatoryConsiderations` | Known regulatory concerns |
| `architecturalImplications` | Consequences for architecture |
| `unresolvedJurisdictionRequirements` | Requirements that still need jurisdiction-specific review |

The jurisdiction field is intentionally explicit. Empty means none are recorded;
it does not prove that no jurisdiction-specific requirement exists.

TypeScript and JSON Schema define all ten fields and conditionally require the
profile for a `domain-knowledge` record. Runtime requires the profile object but
explicitly validates all ten required arrays, including uniqueness within each
array. A profile supplied on another record type is still validated.

## Related Contracts

`KnowledgeSourceReference` contains `sourceId` and non-empty
`supportedClaims`. Source metadata is normalized separately rather than copied
into each record. See `knowledge-sources.md`.

`KnowledgeRelationship` contains `id`, `sourceId`, `type`, `targetId`,
`explanation`, `strength`, and `evidenceReferences`. See
`knowledge-relationships.md`.

`KnowledgeTaxonomy` contains a semantic `version` and domains. Each domain has
`id`, `name`, `description`, `packageId`, and non-empty `units`; each unit has an
`id` and `name`. Runtime taxonomy validation checks version syntax, non-empty
domains and units, unique domain IDs, and globally unique unit IDs.

`KnowledgeWorkQueue` contains `version`, `reviewedAt`, and entries with
`packageId`, `status`, and concrete `unitIds`. JSON Schemas are supplied for both
the taxonomy and work queue. During Brain initialization, runtime validators
also check taxonomy structure and ensure work-queue package and unit IDs belong
to the taxonomy, package entries are unique, and every unfinished package has
one queue entry.

## Remaining Enforcement Differences

These are current implementation differences, not additional guarantees:

| Area | JSON Schema | Hand-written runtime validation |
|---|---|---|
| Schema execution | Defines machine-readable constraints but is not run by an external engine | Runs explicit TypeScript validators during package admission |
| Unknown properties | Declares `additionalProperties: false` | Explicitly rejects unknown properties in validated package, record, relationship, source, manifest, taxonomy, and work-queue objects |
| Property-key uniqueness | `uniqueItems` compares complete objects and cannot enforce uniqueness by one property for dependencies, source references, taxonomy entries, or work-queue entries | Compares the relevant IDs directly and rejects repeated ownership or reference keys |

Package authors should satisfy the JSON Schemas and runtime validators. Package
admission itself follows the runtime validators.
