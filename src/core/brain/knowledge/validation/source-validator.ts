import {
  KnowledgeSource,
  KnowledgeSourceType,
  KnowledgeValidationIssue,
  KnowledgeValidationResult,
} from '../domain/index.js';
import {
  addIssue,
  isIsoDate,
  isNonEmptyString,
  isPublicationDate,
  isStringArray,
  validateKnownKeys,
} from './validation-helpers.js';

const sourceTypes: KnowledgeSourceType[] = [
  'standard',
  'book',
  'paper',
  'specification',
  'official-documentation',
  'architecture-organization',
];

export const validateKnowledgeSource = (
  source: KnowledgeSource,
  path = 'source'
): KnowledgeValidationResult => {
  const issues: KnowledgeValidationIssue[] = [];
  validateKnownKeys(
    source as unknown as Record<string, unknown>,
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
    path,
    issues
  );
  if (!isNonEmptyString(source.id)) {
    addIssue(issues, 'SOURCE_ID_REQUIRED', `${path}.id`, 'Source ID is required.');
  }
  if (!isNonEmptyString(source.title)) {
    addIssue(
      issues,
      'SOURCE_TITLE_REQUIRED',
      `${path}.title`,
      'Source title is required.'
    );
  }
  if (!isStringArray(source.authors) || source.authors.length === 0) {
    addIssue(
      issues,
      'SOURCE_AUTHORS_INVALID',
      `${path}.authors`,
      'Source authors must be non-empty strings.'
    );
  } else if (new Set(source.authors).size !== source.authors.length) {
    addIssue(
      issues,
      'SOURCE_AUTHORS_DUPLICATED',
      `${path}.authors`,
      'Source authors must be unique.'
    );
  }
  if (!sourceTypes.includes(source.sourceType)) {
    addIssue(
      issues,
      'SOURCE_TYPE_INVALID',
      `${path}.sourceType`,
      `Unsupported source type '${String(source.sourceType)}'.`
    );
  }
  if (!isIsoDate(source.reviewedAt)) {
    addIssue(
      issues,
      'SOURCE_REVIEW_DATE_INVALID',
      `${path}.reviewedAt`,
      'Source reviewedAt must be YYYY-MM-DD.'
    );
  }
  if (!isNonEmptyString(source.url) && !isNonEmptyString(source.identifier)) {
    addIssue(
      issues,
      'SOURCE_LOCATOR_REQUIRED',
      path,
      'Source requires a URL or identifier.'
    );
  }
  if (source.organization !== undefined && !isNonEmptyString(source.organization)) {
    addIssue(
      issues,
      'SOURCE_ORGANIZATION_INVALID',
      `${path}.organization`,
      'Source organization must be non-empty when provided.'
    );
  }
  if (
    source.publicationDate !== undefined &&
    !isPublicationDate(source.publicationDate)
  ) {
    addIssue(
      issues,
      'SOURCE_PUBLICATION_DATE_INVALID',
      `${path}.publicationDate`,
      'Publication date must be YYYY, YYYY-MM, or YYYY-MM-DD.'
    );
  }
  if (source.identifier !== undefined && !isNonEmptyString(source.identifier)) {
    addIssue(
      issues,
      'SOURCE_IDENTIFIER_INVALID',
      `${path}.identifier`,
      'Source identifier must be non-empty when provided.'
    );
  }
  if (source.url !== undefined) {
    if (!isNonEmptyString(source.url)) {
      addIssue(
        issues,
        'SOURCE_URL_INVALID',
        `${path}.url`,
        'Source URL must be a non-empty absolute URL.'
      );
      return { valid: issues.length === 0, issues };
    }
    try {
      new URL(source.url);
    } catch {
      addIssue(
        issues,
        'SOURCE_URL_INVALID',
        `${path}.url`,
        'Source URL must be an absolute URL.'
      );
    }
  }

  return { valid: issues.length === 0, issues };
};
