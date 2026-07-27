import {
  KnowledgeValidationIssue,
  KnowledgeValidationResult,
} from '../domain/index.js';
import {
  addIssue,
  isObjectRecord,
  validateKnownKeys,
} from './validation-helpers.js';

const requireObjectItems = (
  value: unknown,
  path: string,
  issues: KnowledgeValidationIssue[]
): void => {
  if (!Array.isArray(value)) return;
  value.forEach((item, index) => {
    if (!isObjectRecord(item)) {
      addIssue(
        issues,
        'PACKAGE_ITEM_INVALID',
        `${path}[${index}]`,
        `${path} entries must be objects.`
      );
    }
  });
};

const requireArray = (
  value: unknown,
  path: string,
  issues: KnowledgeValidationIssue[]
): void => {
  if (!Array.isArray(value)) {
    addIssue(
      issues,
      'PACKAGE_FIELD_ARRAY_INVALID',
      path,
      `${path} must be an array.`
    );
  }
};

export const validateKnowledgePackageShape = (
  value: unknown
): KnowledgeValidationResult => {
  const issues: KnowledgeValidationIssue[] = [];
  if (!isObjectRecord(value)) {
    addIssue(
      issues,
      'PACKAGE_INVALID',
      'package',
      'Knowledge package must be an object.'
    );
    return { valid: false, issues };
  }
  validateKnownKeys(
    value,
    ['manifest', 'sources', 'records', 'relationships'],
    'package',
    issues
  );

  if (!isObjectRecord(value.manifest)) {
    addIssue(
      issues,
      'PACKAGE_MANIFEST_INVALID',
      'manifest',
      'Package manifest must be an object.'
    );
  } else {
    validateKnownKeys(
      value.manifest,
      [
        'id',
        'name',
        'version',
        'description',
        'dependencies',
        'knowledgeCount',
        'relationshipCount',
        'sourceCount',
        'checksum',
        'status',
        'taxonomyDomains',
        'lastReviewedAt',
      ],
      'manifest',
      issues
    );
    requireArray(value.manifest.dependencies, 'manifest.dependencies', issues);
    requireArray(
      value.manifest.taxonomyDomains,
      'manifest.taxonomyDomains',
      issues
    );
    requireObjectItems(value.manifest.dependencies, 'manifest.dependencies', issues);
  }

  for (const field of ['sources', 'records', 'relationships'] as const) {
    if (!Array.isArray(value[field])) {
      addIssue(
        issues,
        'PACKAGE_PAYLOAD_INVALID',
        field,
        `Package ${field} must be an array.`
      );
      continue;
    }
    requireObjectItems(value[field], field, issues);
  }

  if (Array.isArray(value.records)) {
    value.records.forEach((record, recordIndex) => {
      if (!isObjectRecord(record)) return;
      validateKnownKeys(
        record,
        [
          'id',
          'type',
          'name',
          'summary',
          'description',
          'status',
          'version',
          'packageId',
          'taxonomyIds',
          'tags',
          'contexts',
          'forces',
          'benefits',
          'liabilities',
          'risks',
          'contraindications',
          'alternatives',
          'qualityAttributes',
          'qualityAttributeScenarios',
          'technologyProfile',
          'domainProfile',
          'relationshipIds',
          'sources',
          'disagreements',
          'lastReviewedAt',
        ],
        `records[${recordIndex}]`,
        issues
      );
      for (const field of [
        'taxonomyIds',
        'tags',
        'contexts',
        'forces',
        'benefits',
        'liabilities',
        'risks',
        'contraindications',
        'alternatives',
        'qualityAttributes',
        'relationshipIds',
        'sources',
        'disagreements',
      ] as const) {
        requireArray(record[field], `records[${recordIndex}].${field}`, issues);
      }
      requireObjectItems(record.sources, `records[${recordIndex}].sources`, issues);
      requireObjectItems(
        record.qualityAttributeScenarios,
        `records[${recordIndex}].qualityAttributeScenarios`,
        issues
      );
      for (const profile of ['technologyProfile', 'domainProfile'] as const) {
        if (record[profile] !== undefined && !isObjectRecord(record[profile])) {
          addIssue(
            issues,
            'RECORD_PROFILE_INVALID',
            `records[${recordIndex}].${profile}`,
            `${profile} must be an object when provided.`
          );
        }
      }
    });
  }
  if (Array.isArray(value.sources)) {
    value.sources.forEach((source, sourceIndex) => {
      if (!isObjectRecord(source)) return;
      validateKnownKeys(
        source,
        [
          'id',
          'title',
          'authors',
          'organization',
          'sourceType',
          'publicationDate',
          'url',
          'identifier',
          'reviewedAt',
        ],
        `sources[${sourceIndex}]`,
        issues
      );
      requireArray(source.authors, `sources[${sourceIndex}].authors`, issues);
    });
  }
  if (Array.isArray(value.relationships)) {
    value.relationships.forEach((relationship, relationshipIndex) => {
      if (!isObjectRecord(relationship)) return;
      validateKnownKeys(
        relationship,
        [
          'id',
          'sourceId',
          'type',
          'targetId',
          'explanation',
          'strength',
          'evidenceReferences',
        ],
        `relationships[${relationshipIndex}]`,
        issues
      );
      requireArray(
        relationship.evidenceReferences,
        `relationships[${relationshipIndex}].evidenceReferences`,
        issues
      );
    });
  }

  return { valid: issues.length === 0, issues };
};
