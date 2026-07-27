import {
  KnowledgePackageManifest,
  KnowledgeValidationIssue,
  KnowledgeValidationResult,
} from '../domain/index.js';
import {
  isSupportedVersionRange,
  parseSemanticVersion,
} from '../services/knowledge-version.js';
import {
  addIssue,
  isIsoDate,
  isNonEmptyString,
  isObjectRecord,
  isStringArray,
  validateKnownKeys,
} from './validation-helpers.js';

export const validateKnowledgeManifest = (
  manifest: KnowledgePackageManifest,
  path = 'manifest'
): KnowledgeValidationResult => {
  const issues: KnowledgeValidationIssue[] = [];
  validateKnownKeys(
    manifest as unknown as Record<string, unknown>,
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
    path,
    issues
  );
  for (const [field, value] of [
    ['id', manifest.id],
    ['name', manifest.name],
    ['description', manifest.description],
  ] as const) {
    if (!isNonEmptyString(value)) {
      addIssue(
        issues,
        'MANIFEST_FIELD_REQUIRED',
        `${path}.${field}`,
        `${field} is required.`
      );
    }
  }
  if (!parseSemanticVersion(manifest.version)) {
    addIssue(
      issues,
      'MANIFEST_VERSION_INVALID',
      `${path}.version`,
      'Manifest version must use major.minor.patch.'
    );
  }
  if (!['draft', 'ready', 'deprecated'].includes(manifest.status)) {
    addIssue(
      issues,
      'MANIFEST_STATUS_INVALID',
      `${path}.status`,
      `Unsupported manifest status '${String(manifest.status)}'.`
    );
  }
  for (const field of [
    'knowledgeCount',
    'relationshipCount',
    'sourceCount',
  ] as const) {
    if (!Number.isInteger(manifest[field]) || manifest[field] < 0) {
      addIssue(
        issues,
        'MANIFEST_COUNT_INVALID',
        `${path}.${field}`,
        `${field} must be a non-negative integer.`
      );
    }
  }
  if (!/^fnv1a32:[0-9a-f]{8}$/.test(manifest.checksum)) {
    addIssue(
      issues,
      'MANIFEST_CHECKSUM_INVALID',
      `${path}.checksum`,
      'Checksum must use fnv1a32:<8 lowercase hex characters>.'
    );
  }
  if (!isIsoDate(manifest.lastReviewedAt)) {
    addIssue(
      issues,
      'MANIFEST_REVIEW_DATE_INVALID',
      `${path}.lastReviewedAt`,
      'Manifest lastReviewedAt must be YYYY-MM-DD.'
    );
  }
  const dependencies = Array.isArray(manifest.dependencies)
    ? manifest.dependencies
    : [];
  if (!Array.isArray(manifest.dependencies)) {
    addIssue(
      issues,
      'MANIFEST_DEPENDENCIES_INVALID',
      `${path}.dependencies`,
      'Manifest dependencies must be an array.'
    );
  }
  dependencies.forEach((dependency, index) => {
    if (
      !isObjectRecord(dependency) ||
      !isNonEmptyString(dependency.id) ||
      !isNonEmptyString(dependency.versionRange)
    ) {
      addIssue(
        issues,
        'MANIFEST_DEPENDENCY_INVALID',
        `${path}.dependencies[${index}]`,
        'Dependencies require id and versionRange.'
      );
      return;
    }
    validateKnownKeys(
      dependency,
      ['id', 'versionRange'],
      `${path}.dependencies[${index}]`,
      issues
    );
    if (!isSupportedVersionRange(dependency.versionRange)) {
      addIssue(
        issues,
        'MANIFEST_DEPENDENCY_RANGE_INVALID',
        `${path}.dependencies[${index}].versionRange`,
        'Dependency versionRange must be *, exact, >=, or ^ followed by major.minor.patch.'
      );
    }
  });
  if (
    new Set(
      dependencies
        .filter(isObjectRecord)
        .map((dependency) => dependency.id)
        .filter(isNonEmptyString)
    ).size !==
    dependencies.filter(
      (dependency) =>
        isObjectRecord(dependency) && isNonEmptyString(dependency.id)
    ).length
  ) {
    addIssue(
      issues,
      'MANIFEST_DEPENDENCY_DUPLICATE',
      `${path}.dependencies`,
      'Package dependencies must be unique.'
    );
  }
  if (
    !isStringArray(manifest.taxonomyDomains) ||
    manifest.taxonomyDomains.length === 0
  ) {
    addIssue(
      issues,
      'MANIFEST_TAXONOMY_REQUIRED',
      `${path}.taxonomyDomains`,
      'Manifest requires at least one taxonomy domain.'
    );
  } else if (
    new Set(manifest.taxonomyDomains).size !== manifest.taxonomyDomains.length
  ) {
    addIssue(
      issues,
      'MANIFEST_TAXONOMY_DUPLICATE',
      `${path}.taxonomyDomains`,
      'Manifest taxonomy domains must be unique.'
    );
  }

  return { valid: issues.length === 0, issues };
};
