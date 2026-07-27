import {
  KnowledgeTaxonomy,
  KnowledgeValidationIssue,
  KnowledgeValidationResult,
} from '../domain/index.js';
import { parseSemanticVersion } from '../services/knowledge-version.js';
import {
  addIssue,
  isNonEmptyString,
  isObjectRecord,
  validateKnownKeys,
} from './validation-helpers.js';

export const validateKnowledgeTaxonomy = (
  value: unknown
): KnowledgeValidationResult => {
  const issues: KnowledgeValidationIssue[] = [];
  if (!isObjectRecord(value)) {
    addIssue(
      issues,
      'TAXONOMY_INVALID',
      'taxonomy',
      'Taxonomy must be an object.'
    );
    return { valid: false, issues };
  }
  validateKnownKeys(value, ['version', 'domains'], 'taxonomy', issues);
  const taxonomy = value as unknown as KnowledgeTaxonomy;
  if (!parseSemanticVersion(taxonomy.version)) {
    addIssue(
      issues,
      'TAXONOMY_VERSION_INVALID',
      'taxonomy.version',
      'Taxonomy version must use major.minor.patch.'
    );
  }
  if (!Array.isArray(taxonomy.domains) || taxonomy.domains.length === 0) {
    addIssue(
      issues,
      'TAXONOMY_DOMAINS_REQUIRED',
      'taxonomy.domains',
      'Taxonomy requires at least one domain.'
    );
    return { valid: false, issues };
  }

  const domainIds = new Set<string>();
  const unitIds = new Set<string>();
  taxonomy.domains.forEach((domain, domainIndex) => {
    if (!isObjectRecord(domain)) {
      addIssue(
        issues,
        'TAXONOMY_DOMAIN_INVALID',
        `taxonomy.domains[${domainIndex}]`,
        'Taxonomy domains must be objects.'
      );
      return;
    }
    validateKnownKeys(
      domain,
      ['id', 'name', 'description', 'packageId', 'units'],
      `taxonomy.domains[${domainIndex}]`,
      issues
    );
    if (!isNonEmptyString(domain.id) || domainIds.has(domain.id)) {
      addIssue(
        issues,
        'TAXONOMY_DOMAIN_ID_INVALID',
        `taxonomy.domains[${domainIndex}].id`,
        `Domain ID '${String(domain.id)}' is empty or duplicated.`
      );
    }
    if (isNonEmptyString(domain.id)) {
      if (unitIds.has(domain.id)) {
        addIssue(
          issues,
          'TAXONOMY_ID_COLLISION',
          `taxonomy.domains[${domainIndex}].id`,
          `Taxonomy ID '${domain.id}' is used by both a domain and a unit.`
        );
      }
      domainIds.add(domain.id);
    }
    for (const field of ['name', 'description', 'packageId'] as const) {
      if (!isNonEmptyString(domain[field])) {
        addIssue(
          issues,
          'TAXONOMY_DOMAIN_FIELD_REQUIRED',
          `taxonomy.domains[${domainIndex}].${field}`,
          `${field} is required.`
        );
      }
    }
    if (!Array.isArray(domain.units) || domain.units.length === 0) {
      addIssue(
        issues,
        'TAXONOMY_UNITS_REQUIRED',
        `taxonomy.domains[${domainIndex}].units`,
        `Domain '${domain.id}' requires defined units.`
      );
      return;
    }
    domain.units.forEach((unit, unitIndex) => {
      if (!isObjectRecord(unit)) {
        addIssue(
          issues,
          'TAXONOMY_UNIT_INVALID',
          `taxonomy.domains[${domainIndex}].units[${unitIndex}]`,
          'Taxonomy units must be objects.'
        );
        return;
      }
      validateKnownKeys(
        unit,
        ['id', 'name'],
        `taxonomy.domains[${domainIndex}].units[${unitIndex}]`,
        issues
      );
      if (!isNonEmptyString(unit.id) || unitIds.has(unit.id)) {
        addIssue(
          issues,
          'TAXONOMY_UNIT_ID_INVALID',
          `taxonomy.domains[${domainIndex}].units[${unitIndex}].id`,
          `Unit ID '${String(unit.id)}' is empty or duplicated.`
        );
      }
      if (isNonEmptyString(unit.id)) {
        if (domainIds.has(unit.id)) {
          addIssue(
            issues,
            'TAXONOMY_ID_COLLISION',
            `taxonomy.domains[${domainIndex}].units[${unitIndex}].id`,
            `Taxonomy ID '${unit.id}' is used by both a domain and a unit.`
          );
        }
        unitIds.add(unit.id);
      }
      if (!isNonEmptyString(unit.name)) {
        addIssue(
          issues,
          'TAXONOMY_UNIT_NAME_REQUIRED',
          `taxonomy.domains[${domainIndex}].units[${unitIndex}].name`,
          'Taxonomy unit name is required.'
        );
      }
    });
  });

  return { valid: issues.length === 0, issues };
};
