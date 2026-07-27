import {
  KnowledgeRecord,
  KnowledgeStatus,
  KnowledgeType,
  KnowledgeValidationIssue,
  KnowledgeValidationResult,
} from '../domain/index.js';
import { parseSemanticVersion } from '../services/knowledge-version.js';
import {
  addIssue,
  isIsoDate,
  isNonEmptyString,
  isObjectRecord,
  isStringArray,
  validateKnownKeys,
} from './validation-helpers.js';

const statuses: KnowledgeStatus[] = [
  'draft',
  'needs-review',
  'disputed',
  'deprecated',
  'verified',
];

const types: KnowledgeType[] = [
  'architecture-foundation',
  'architecture-style',
  'design-pattern',
  'quality-attribute',
  'distributed-systems-concept',
  'data-architecture-concept',
  'api-integration-concept',
  'security-architecture-concept',
  'cloud-infrastructure-concept',
  'devops-delivery-concept',
  'observability-concept',
  'architecture-documentation',
  'domain-driven-design-concept',
  'architecture-governance',
  'technology',
  'domain-knowledge',
];

export const validateKnowledgeRecord = (
  record: KnowledgeRecord,
  sourceIds: Set<string>,
  path = 'record'
): KnowledgeValidationResult => {
  const issues: KnowledgeValidationIssue[] = [];
  validateKnownKeys(
    record as unknown as Record<string, unknown>,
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
    path,
    issues
  );
  const taxonomyIds = Array.isArray(record.taxonomyIds)
    ? record.taxonomyIds
    : [];
  const rawSourceReferences = Array.isArray(record.sources) ? record.sources : [];
  const sourceReferences = rawSourceReferences.filter(isObjectRecord);
  const disagreements = Array.isArray(record.disagreements)
    ? record.disagreements
    : [];
  if (!Array.isArray(record.sources)) {
    addIssue(
      issues,
      'RECORD_SOURCES_INVALID',
      `${path}.sources`,
      'Record sources must be an array.'
    );
  }
  rawSourceReferences.forEach((reference, index) => {
    if (!isObjectRecord(reference)) {
      addIssue(
        issues,
        'RECORD_SOURCE_REFERENCE_INVALID',
        `${path}.sources[${index}]`,
        'Record source references must be objects.'
      );
    }
  });
  const requiredStrings: Array<[keyof KnowledgeRecord, unknown]> = [
    ['id', record.id],
    ['name', record.name],
    ['summary', record.summary],
    ['description', record.description],
    ['packageId', record.packageId],
  ];
  for (const [field, value] of requiredStrings) {
    if (!isNonEmptyString(value)) {
      addIssue(
        issues,
        'RECORD_FIELD_REQUIRED',
        `${path}.${field}`,
        `${String(field)} is required.`
      );
    }
  }
  if (!types.includes(record.type)) {
    addIssue(
      issues,
      'RECORD_TYPE_INVALID',
      `${path}.type`,
      `Unsupported knowledge type '${String(record.type)}'.`
    );
  }
  if (!statuses.includes(record.status)) {
    addIssue(
      issues,
      'RECORD_STATUS_INVALID',
      `${path}.status`,
      `Unsupported knowledge status '${String(record.status)}'.`
    );
  }
  if (!parseSemanticVersion(record.version)) {
    addIssue(
      issues,
      'RECORD_VERSION_INVALID',
      `${path}.version`,
      'Record version must use major.minor.patch.'
    );
  }
  if (!isIsoDate(record.lastReviewedAt)) {
    addIssue(
      issues,
      'RECORD_REVIEW_DATE_INVALID',
      `${path}.lastReviewedAt`,
      'Record lastReviewedAt must be YYYY-MM-DD.'
    );
  }

  const arrayFields: Array<[keyof KnowledgeRecord, unknown]> = [
    ['taxonomyIds', record.taxonomyIds],
    ['tags', record.tags],
    ['contexts', record.contexts],
    ['forces', record.forces],
    ['benefits', record.benefits],
    ['liabilities', record.liabilities],
    ['risks', record.risks],
    ['contraindications', record.contraindications],
    ['alternatives', record.alternatives],
    ['qualityAttributes', record.qualityAttributes],
    ['relationshipIds', record.relationshipIds],
    ['disagreements', record.disagreements],
  ];
  for (const [field, value] of arrayFields) {
    if (!isStringArray(value) && !(Array.isArray(value) && value.length === 0)) {
      addIssue(
        issues,
        'RECORD_ARRAY_INVALID',
        `${path}.${field}`,
        `${String(field)} must contain strings.`
      );
    } else if (new Set(value as string[]).size !== (value as string[]).length) {
      addIssue(
        issues,
        'RECORD_ARRAY_DUPLICATE',
        `${path}.${field}`,
        `${String(field)} must contain unique values.`
      );
    }
  }

  if (taxonomyIds.length === 0) {
    addIssue(
      issues,
      'RECORD_TAXONOMY_REQUIRED',
      `${path}.taxonomyIds`,
      'At least one taxonomy unit is required.'
    );
  }
  if (record.status === 'verified' && sourceReferences.length === 0) {
    addIssue(
      issues,
      'VERIFIED_RECORD_SOURCE_REQUIRED',
      `${path}.sources`,
      'Verified records require at least one source.'
    );
  }
  sourceReferences.forEach((reference, index) => {
    validateKnownKeys(
      reference as unknown as Record<string, unknown>,
      ['sourceId', 'supportedClaims'],
      `${path}.sources[${index}]`,
      issues
    );
    if (!isNonEmptyString(reference.sourceId)) {
      addIssue(
        issues,
        'RECORD_SOURCE_ID_REQUIRED',
        `${path}.sources[${index}].sourceId`,
        'Source reference ID is required.'
      );
    } else if (!sourceIds.has(reference.sourceId)) {
      addIssue(
        issues,
        'RECORD_SOURCE_MISSING',
        `${path}.sources[${index}].sourceId`,
        `Source '${reference.sourceId}' does not exist.`
      );
    }
    if (
      !isStringArray(reference.supportedClaims) ||
      reference.supportedClaims.length === 0
    ) {
      addIssue(
        issues,
        'SUPPORTED_CLAIMS_REQUIRED',
        `${path}.sources[${index}].supportedClaims`,
        'Source references require supported claims.'
      );
    } else if (
      new Set(reference.supportedClaims).size !==
      reference.supportedClaims.length
    ) {
      addIssue(
        issues,
        'SUPPORTED_CLAIMS_DUPLICATE',
        `${path}.sources[${index}].supportedClaims`,
        'Supported claims must be unique.'
      );
    }
  });
  if (
    new Set(sourceReferences.map((reference) => reference.sourceId)).size !==
    sourceReferences.length
  ) {
    addIssue(
      issues,
      'RECORD_SOURCE_DUPLICATE',
      `${path}.sources`,
      'Record source references must be unique.'
    );
  }
  if (record.status === 'disputed' && disagreements.length === 0) {
    addIssue(
      issues,
      'DISPUTED_RECORD_EXPLANATION_REQUIRED',
      `${path}.disagreements`,
      'Disputed records must describe the disagreement.'
    );
  }

  const scenarios = record.qualityAttributeScenarios;
  if (
    record.type === 'quality-attribute' &&
    (!Array.isArray(scenarios) || scenarios.length === 0)
  ) {
    addIssue(
      issues,
      'QUALITY_SCENARIO_REQUIRED',
      `${path}.qualityAttributeScenarios`,
      'Quality attribute records require at least one measurable scenario.'
    );
  }
  if (scenarios !== undefined) {
    if (!Array.isArray(scenarios)) {
      addIssue(
        issues,
        'QUALITY_SCENARIO_INVALID',
        `${path}.qualityAttributeScenarios`,
        'Quality attribute scenarios must be an array.'
      );
    } else {
      scenarios.forEach((scenario, index) => {
        if (!isObjectRecord(scenario)) {
          addIssue(
            issues,
            'QUALITY_SCENARIO_INVALID',
            `${path}.qualityAttributeScenarios[${index}]`,
            'Quality attribute scenarios must be objects.'
          );
          return;
        }
        validateKnownKeys(
          scenario,
          [
            'source',
            'stimulus',
            'environment',
            'artifact',
            'response',
            'responseMeasure',
          ],
          `${path}.qualityAttributeScenarios[${index}]`,
          issues
        );
        for (const field of [
          'source',
          'stimulus',
          'environment',
          'artifact',
          'response',
          'responseMeasure',
        ] as const) {
          const value = scenario[field];
          if (!isNonEmptyString(value)) {
            addIssue(
              issues,
              'QUALITY_SCENARIO_FIELD_REQUIRED',
              `${path}.qualityAttributeScenarios[${index}].${field}`,
              `${field} is required for a quality attribute scenario.`
            );
          }
        }
      });
    }
  }

  const technologyProfile = record.technologyProfile;
  if (record.type === 'technology' && technologyProfile === undefined) {
    addIssue(
      issues,
      'TECHNOLOGY_PROFILE_REQUIRED',
      `${path}.technologyProfile`,
      'Technology records require a technology profile.'
    );
  }
  if (technologyProfile !== undefined) {
    const profile = technologyProfile;
    if (!isObjectRecord(profile)) {
      addIssue(
        issues,
        'TECHNOLOGY_PROFILE_INVALID',
        `${path}.technologyProfile`,
        'Technology profile must be an object.'
      );
    } else {
      validateKnownKeys(
        profile,
        [
          'category',
          'capabilities',
          'strengths',
          'limitations',
          'commonUseCases',
          'operationalComplexity',
          'scalingModel',
          'consistencyModel',
          'deploymentModel',
          'licensingCategory',
          'maturity',
          'ecosystem',
          'integrationRelationships',
          'incompatibleAssumptions',
        ],
        `${path}.technologyProfile`,
        issues
      );
      for (const field of [
        'capabilities',
        'strengths',
        'limitations',
        'commonUseCases',
        'ecosystem',
        'integrationRelationships',
        'incompatibleAssumptions',
      ] as const) {
        if (!isStringArray(profile[field])) {
          addIssue(
            issues,
            'TECHNOLOGY_PROFILE_ARRAY_INVALID',
            `${path}.technologyProfile.${field}`,
            `${field} must contain strings.`
          );
        } else if (new Set(profile[field]).size !== profile[field].length) {
          addIssue(
            issues,
            'TECHNOLOGY_PROFILE_ARRAY_DUPLICATE',
            `${path}.technologyProfile.${field}`,
            `${field} must contain unique values.`
          );
        }
      }
      for (const field of [
        'category',
        'scalingModel',
        'consistencyModel',
        'deploymentModel',
        'licensingCategory',
      ] as const) {
        if (!isNonEmptyString(profile[field])) {
          addIssue(
            issues,
            'TECHNOLOGY_PROFILE_FIELD_REQUIRED',
            `${path}.technologyProfile.${field}`,
            `${field} is required.`
          );
        }
      }
      if (!['low', 'medium', 'high'].includes(profile.operationalComplexity)) {
        addIssue(
          issues,
          'TECHNOLOGY_COMPLEXITY_INVALID',
          `${path}.technologyProfile.operationalComplexity`,
          'Operational complexity must be low, medium, or high.'
        );
      }
      if (
        !['emerging', 'established', 'mature', 'declining'].includes(
          profile.maturity
        )
      ) {
        addIssue(
          issues,
          'TECHNOLOGY_MATURITY_INVALID',
          `${path}.technologyProfile.maturity`,
          'Technology maturity is invalid.'
        );
      }
    }
  }

  const domainProfile = record.domainProfile;
  if (record.type === 'domain-knowledge' && domainProfile === undefined) {
    addIssue(
      issues,
      'DOMAIN_PROFILE_REQUIRED',
      `${path}.domainProfile`,
      'Domain knowledge records require a domain profile.'
    );
  }
  if (domainProfile !== undefined) {
    const profile = domainProfile;
    if (!isObjectRecord(profile)) {
      addIssue(
        issues,
        'DOMAIN_PROFILE_INVALID',
        `${path}.domainProfile`,
        'Domain profile must be an object.'
      );
    } else {
      validateKnownKeys(
        profile,
        [
          'businessConcepts',
          'commonWorkflows',
          'typicalActors',
          'criticalData',
          'qualityAttributePriorities',
          'typicalIntegrations',
          'commonRisks',
          'regulatoryConsiderations',
          'architecturalImplications',
          'unresolvedJurisdictionRequirements',
        ],
        `${path}.domainProfile`,
        issues
      );
      for (const field of [
        'businessConcepts',
        'commonWorkflows',
        'typicalActors',
        'criticalData',
        'qualityAttributePriorities',
        'typicalIntegrations',
        'commonRisks',
        'regulatoryConsiderations',
        'architecturalImplications',
        'unresolvedJurisdictionRequirements',
      ] as const) {
        const value = profile[field];
        if (!isStringArray(value)) {
          addIssue(
            issues,
            'DOMAIN_PROFILE_ARRAY_INVALID',
            `${path}.domainProfile.${field}`,
            `${field} must contain strings.`
          );
        } else if (new Set(value).size !== value.length) {
          addIssue(
            issues,
            'DOMAIN_PROFILE_ARRAY_DUPLICATE',
            `${path}.domainProfile.${field}`,
            `${field} must contain unique values.`
          );
        }
      }
    }
  }

  return { valid: issues.length === 0, issues };
};
