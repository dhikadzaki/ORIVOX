import {
  KnowledgePackage,
  KnowledgePackageManifest,
  KnowledgeTaxonomy,
  KnowledgeValidationIssue,
  KnowledgeValidationResult,
} from '../domain/index.js';
import { KnowledgeRepository } from '../ports/index.js';
import {
  areKnowledgeValuesEqual,
  calculateKnowledgePackageChecksum,
} from '../services/knowledge-checksum.js';
import {
  compareSemanticVersions,
  parseSemanticVersion,
} from '../services/knowledge-version.js';
import {
  validateInstalledDependents,
  validateInstalledDependencies,
} from './dependency-validator.js';
import { validateKnowledgeManifestCatalog } from './catalog-validator.js';
import { validateKnowledgeManifest } from './manifest-validator.js';
import { validateKnowledgeRecord } from './record-validator.js';
import { validateKnowledgeRelationship } from './relationship-validator.js';
import { validateKnowledgePackageShape } from './package-shape-validator.js';
import { validateKnowledgeSource } from './source-validator.js';
import { validateKnowledgeTaxonomy } from './taxonomy-validator.js';
import { addIssue, isObjectRecord } from './validation-helpers.js';
import { deepFreeze } from '../../../deep-freeze.js';

const findDuplicates = (values: string[]): string[] => {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const value of values) {
    if (seen.has(value)) duplicates.add(value);
    seen.add(value);
  }
  return Array.from(duplicates).sort();
};

export interface KnowledgePackageValidator {
  validate(
    knowledgePackage: unknown,
    repository: KnowledgeRepository,
    availableManifests: KnowledgePackageManifest[]
  ): KnowledgeValidationResult;
}

export const createKnowledgePackageValidator = (
  taxonomy?: KnowledgeTaxonomy
): KnowledgePackageValidator => {
  const stableTaxonomy = taxonomy ? structuredClone(taxonomy) : undefined;
  if (stableTaxonomy) deepFreeze(stableTaxonomy);
  return {
    validate: (value, repository, availableManifests) => {
    const shapeResult = validateKnowledgePackageShape(value);
    if (!shapeResult.valid) return shapeResult;
    const knowledgePackage = value as KnowledgePackage;
    const issues: KnowledgeValidationIssue[] = [];
    const manifestResult = validateKnowledgeManifest(knowledgePackage.manifest);
    issues.push(...manifestResult.issues);
    const discoveredManifest = (
      Array.isArray(availableManifests) ? availableManifests : []
    ).find(
      (manifest) =>
        isObjectRecord(manifest) &&
        manifest.id === knowledgePackage.manifest.id
    );
    if (!discoveredManifest) {
      addIssue(
        issues,
        'PACKAGE_MANIFEST_NOT_DISCOVERED',
        'manifest.id',
        `Package '${knowledgePackage.manifest.id}' has no discovered manifest.`
      );
    } else if (
      !areKnowledgeValuesEqual(discoveredManifest, knowledgePackage.manifest)
    ) {
      addIssue(
        issues,
        'PACKAGE_MANIFEST_DISCOVERY_MISMATCH',
        'manifest',
        `Loaded manifest for '${knowledgePackage.manifest.id}' differs from discovery metadata.`
      );
    }

    if (stableTaxonomy) {
      issues.push(...validateKnowledgeTaxonomy(stableTaxonomy).issues);
      const taxonomyDomainById = new Map(
        stableTaxonomy.domains.map((domain) => [domain.id, domain])
      );
      const taxonomyDomainByTaxonomyId = new Map<string, string>();
      const taxonomyUnitIds = new Set<string>();
      for (const domain of stableTaxonomy.domains) {
        taxonomyDomainByTaxonomyId.set(domain.id, domain.id);
        for (const unit of domain.units) {
          taxonomyDomainByTaxonomyId.set(unit.id, domain.id);
          taxonomyUnitIds.add(unit.id);
        }
      }
      const manifestDomains = Array.isArray(
        knowledgePackage.manifest.taxonomyDomains
      )
        ? knowledgePackage.manifest.taxonomyDomains
        : [];
      const claimedDomains = new Set(manifestDomains);
      manifestDomains.forEach((domainId, index) => {
        const domain = taxonomyDomainById.get(domainId);
        if (!domain) {
          addIssue(
            issues,
            'PACKAGE_TAXONOMY_DOMAIN_MISSING',
            `manifest.taxonomyDomains[${index}]`,
            `Taxonomy domain '${domainId}' does not exist.`
          );
        } else if (domain.packageId !== knowledgePackage.manifest.id) {
          addIssue(
            issues,
            'PACKAGE_TAXONOMY_DOMAIN_OWNER_MISMATCH',
            `manifest.taxonomyDomains[${index}]`,
            `Taxonomy domain '${domainId}' belongs to package '${domain.packageId}'.`
          );
        }
      });
      knowledgePackage.records.forEach((record, recordIndex) => {
        const recordTaxonomyIds = Array.isArray(record.taxonomyIds)
          ? record.taxonomyIds
          : [];
        recordTaxonomyIds.forEach((taxonomyId, taxonomyIndex) => {
          const domainId = taxonomyDomainByTaxonomyId.get(taxonomyId);
          if (!domainId) {
            addIssue(
              issues,
              'RECORD_TAXONOMY_ID_MISSING',
              `records[${recordIndex}].taxonomyIds[${taxonomyIndex}]`,
              `Taxonomy ID '${taxonomyId}' does not exist.`
            );
          } else if (!claimedDomains.has(domainId)) {
            addIssue(
              issues,
              'RECORD_TAXONOMY_DOMAIN_NOT_CLAIMED',
              `records[${recordIndex}].taxonomyIds[${taxonomyIndex}]`,
              `Taxonomy ID '${taxonomyId}' belongs to unclaimed domain '${domainId}'.`
            );
          }
        });
        if (
          recordTaxonomyIds.length > 0 &&
          !recordTaxonomyIds.some((taxonomyId) => taxonomyUnitIds.has(taxonomyId))
        ) {
          addIssue(
            issues,
            'RECORD_TAXONOMY_UNIT_REQUIRED',
            `records[${recordIndex}].taxonomyIds`,
            'Records must map to at least one concrete taxonomy unit.'
          );
        }
      });
    }

    if (knowledgePackage.manifest.status !== 'ready') {
      addIssue(
        issues,
        'PACKAGE_NOT_READY',
        'manifest.status',
        `Package '${knowledgePackage.manifest.id}' is not marked ready.`
      );
    }

    const graphResult = stableTaxonomy
      ? validateKnowledgeManifestCatalog(availableManifests, stableTaxonomy, {
          requireAllTaxonomyPackages: false,
        })
      : { valid: true, issues: [] };
    const dependencyResult = validateInstalledDependencies(
      knowledgePackage.manifest,
      repository
    );
    const dependentResult = validateInstalledDependents(
      knowledgePackage.manifest,
      repository
    );
    issues.push(
      ...graphResult.issues,
      ...dependencyResult.issues,
      ...dependentResult.issues
    );

    const countChecks: Array<[number, number, string]> = [
      [
        knowledgePackage.manifest.knowledgeCount,
        knowledgePackage.records.length,
        'knowledgeCount',
      ],
      [
        knowledgePackage.manifest.relationshipCount,
        knowledgePackage.relationships.length,
        'relationshipCount',
      ],
      [
        knowledgePackage.manifest.sourceCount,
        knowledgePackage.sources.length,
        'sourceCount',
      ],
    ];
    for (const [declared, actual, field] of countChecks) {
      if (declared !== actual) {
        addIssue(
          issues,
          'PACKAGE_COUNT_MISMATCH',
          `manifest.${field}`,
          `${field} declares ${declared}, but package contains ${actual}.`
        );
      }
    }

    for (const [label, ids] of [
      ['record', knowledgePackage.records.map((record) => record.id)],
      [
        'relationship',
        knowledgePackage.relationships.map((relationship) => relationship.id),
      ],
      ['source', knowledgePackage.sources.map((source) => source.id)],
    ] as const) {
      for (const duplicate of findDuplicates(ids)) {
        addIssue(
          issues,
          'DUPLICATE_ID',
          `${label}s.${duplicate}`,
          `Duplicate ${label} ID '${duplicate}'.`
        );
      }
    }

    const existingManifest = repository.getInstalledPackage(
      knowledgePackage.manifest.id
    );
    if (
      existingManifest &&
      parseSemanticVersion(knowledgePackage.manifest.version) &&
      parseSemanticVersion(existingManifest.version) &&
      compareSemanticVersions(
        knowledgePackage.manifest.version,
        existingManifest.version
      ) <= 0
    ) {
      addIssue(
        issues,
        'PACKAGE_VERSION_NOT_NEWER',
        'manifest.version',
        `Upgrade version ${knowledgePackage.manifest.version} must be newer than installed ${existingManifest.version}.`
      );
    }

    const packageRecordIds = new Set(
      knowledgePackage.records.map((record) => record.id)
    );
    const retainedRecords = repository
      .getAllRecords()
      .filter((record) => record.packageId !== knowledgePackage.manifest.id);
    const allRecordIds = new Set([
      ...retainedRecords.map((record) => record.id),
      ...packageRecordIds,
    ]);
    const packageSourceIds = new Set(
      knowledgePackage.sources.map((source) => source.id)
    );
    const retainedSourceIds = repository
      .getAllSources()
      .filter((source) =>
        repository
          .getSourcePackageIds(source.id)
          .some((owner) => owner !== knowledgePackage.manifest.id)
      )
      .map((source) => source.id);
    const projectedSourceIds = new Set([
      ...retainedSourceIds,
      ...packageSourceIds,
    ]);
    const retainedRelationships = repository
      .getAllRelationships()
      .filter(
        (relationship) =>
          repository.getRelationshipPackageId(relationship.id) !==
          knowledgePackage.manifest.id
      );

    knowledgePackage.sources.forEach((source, index) => {
      const existing = repository.getSourceById(source.id);
      if (existing && !areKnowledgeValuesEqual(existing, source)) {
        const hasOtherOwner = repository
          .getSourcePackageIds(source.id)
          .some((owner) => owner !== knowledgePackage.manifest.id);
        if (hasOtherOwner) {
          addIssue(
            issues,
            'DUPLICATE_SOURCE_ID_CONFLICT',
            `sources[${index}].id`,
            `Source ID '${source.id}' has conflicting metadata.`
          );
        }
      }
      issues.push(
        ...validateKnowledgeSource(source, `sources[${index}]`).issues
      );
    });
    knowledgePackage.records.forEach((record, index) => {
      if (record.packageId !== knowledgePackage.manifest.id) {
        addIssue(
          issues,
          'RECORD_PACKAGE_MISMATCH',
          `records[${index}].packageId`,
          `Record belongs to '${record.packageId}', not '${knowledgePackage.manifest.id}'.`
        );
      }
      const existing = repository.getRecordById(record.id);
      if (existing && existing.packageId !== knowledgePackage.manifest.id) {
        addIssue(
          issues,
          'DUPLICATE_RECORD_ID',
          `records[${index}].id`,
          `Record ID '${record.id}' is owned by package '${existing.packageId}'.`
        );
      }
      issues.push(
        ...validateKnowledgeRecord(
          record,
          packageSourceIds,
          `records[${index}]`
        ).issues
      );
    });
    knowledgePackage.relationships.forEach((relationship, index) => {
      const owner = repository.getRelationshipPackageId(relationship.id);
      if (owner && owner !== knowledgePackage.manifest.id) {
        addIssue(
          issues,
          'DUPLICATE_RELATIONSHIP_ID',
          `relationships[${index}].id`,
          `Relationship ID '${relationship.id}' is owned by package '${owner}'.`
        );
      }
      issues.push(
        ...validateKnowledgeRelationship(
          relationship,
          allRecordIds,
          packageSourceIds,
          `relationships[${index}]`
        ).issues
      );
    });

    for (const record of retainedRecords) {
      for (const reference of record.sources) {
        if (!projectedSourceIds.has(reference.sourceId)) {
          addIssue(
            issues,
            'PACKAGE_UPGRADE_BREAKS_SOURCE_REFERENCE',
            `installedRecords.${record.id}.sources`,
            `Upgrade removes source '${reference.sourceId}' used by record '${record.id}'.`
          );
        }
      }
    }
    for (const relationship of retainedRelationships) {
      if (
        !allRecordIds.has(relationship.sourceId) ||
        !allRecordIds.has(relationship.targetId)
      ) {
        addIssue(
          issues,
          'PACKAGE_UPGRADE_BREAKS_RELATIONSHIP',
          `installedRelationships.${relationship.id}`,
          `Upgrade removes an endpoint used by relationship '${relationship.id}'.`
        );
      }
      for (const sourceId of relationship.evidenceReferences) {
        if (!projectedSourceIds.has(sourceId)) {
          addIssue(
            issues,
            'PACKAGE_UPGRADE_BREAKS_RELATIONSHIP_SOURCE',
            `installedRelationships.${relationship.id}.evidenceReferences`,
            `Upgrade removes source '${sourceId}' used by relationship '${relationship.id}'.`
          );
        }
      }
    }

    const packageRelationships = new Set(
      knowledgePackage.relationships.map((relationship) => relationship.id)
    );
    const projectedRelationshipIds = new Set([
      ...retainedRelationships.map((relationship) => relationship.id),
      ...packageRelationships,
    ]);
    for (const record of retainedRecords) {
      for (const relationshipId of record.relationshipIds) {
        if (!projectedRelationshipIds.has(relationshipId)) {
          addIssue(
            issues,
            'PACKAGE_UPGRADE_BREAKS_RECORD_INDEX',
            `installedRecords.${record.id}.relationshipIds`,
            `Upgrade removes relationship '${relationshipId}' indexed by record '${record.id}'.`
          );
        }
      }
    }
    for (const [index, record] of knowledgePackage.records.entries()) {
      const relationshipIds = Array.isArray(record.relationshipIds)
        ? record.relationshipIds
        : [];
      for (const relationshipId of relationshipIds) {
        if (!packageRelationships.has(relationshipId)) {
          addIssue(
            issues,
            'RECORD_RELATIONSHIP_MISSING',
            `records[${index}].relationshipIds`,
            `Relationship '${relationshipId}' does not exist in the package.`
          );
        }
      }
    }
    for (const [index, relationship] of knowledgePackage.relationships.entries()) {
      for (const recordId of [relationship.sourceId, relationship.targetId]) {
        if (
          packageRecordIds.has(recordId) &&
          !knowledgePackage.records
            .find((record) => record.id === recordId)
            ?.relationshipIds.includes(relationship.id)
        ) {
          addIssue(
            issues,
            'RELATIONSHIP_RECORD_INDEX_MISSING',
            `relationships[${index}]`,
            `Record '${recordId}' does not index relationship '${relationship.id}'.`
          );
        }
      }
    }

    const actualChecksum = calculateKnowledgePackageChecksum(knowledgePackage);
    if (knowledgePackage.manifest.checksum !== actualChecksum) {
      addIssue(
        issues,
        'PACKAGE_CHECKSUM_MISMATCH',
        'manifest.checksum',
        `Expected ${knowledgePackage.manifest.checksum}, calculated ${actualChecksum}.`
      );
    }

    return { valid: issues.length === 0, issues };
    },
  };
};
