import {
  KnowledgeRelationship,
  KnowledgeRelationshipType,
  KnowledgeValidationIssue,
  KnowledgeValidationResult,
} from '../domain/index.js';
import {
  addIssue,
  isNonEmptyString,
  isStringArray,
  validateKnownKeys,
} from './validation-helpers.js';

const relationshipTypes: KnowledgeRelationshipType[] = [
  'requires',
  'supports',
  'improves',
  'reduces',
  'conflicts_with',
  'alternative_to',
  'often_used_with',
  'specialization_of',
  'part_of',
  'applies_to',
  'mitigates',
  'introduces_risk',
  'impacts',
  'constrained_by',
  'implemented_by',
  'related_to',
];

export const validateKnowledgeRelationship = (
  relationship: KnowledgeRelationship,
  recordIds: Set<string>,
  sourceIds: Set<string>,
  path = 'relationship'
): KnowledgeValidationResult => {
  const issues: KnowledgeValidationIssue[] = [];
  validateKnownKeys(
    relationship as unknown as Record<string, unknown>,
    [
      'id',
      'sourceId',
      'type',
      'targetId',
      'explanation',
      'strength',
      'evidenceReferences',
    ],
    path,
    issues
  );
  if (!isNonEmptyString(relationship.id)) {
    addIssue(
      issues,
      'RELATIONSHIP_ID_REQUIRED',
      `${path}.id`,
      'Relationship ID is required.'
    );
  }
  if (!isNonEmptyString(relationship.sourceId)) {
    addIssue(
      issues,
      'RELATIONSHIP_SOURCE_ID_REQUIRED',
      `${path}.sourceId`,
      'Relationship source ID is required.'
    );
  }
  if (!isNonEmptyString(relationship.targetId)) {
    addIssue(
      issues,
      'RELATIONSHIP_TARGET_ID_REQUIRED',
      `${path}.targetId`,
      'Relationship target ID is required.'
    );
  }
  if (!relationshipTypes.includes(relationship.type)) {
    addIssue(
      issues,
      'RELATIONSHIP_TYPE_INVALID',
      `${path}.type`,
      `Unsupported relationship type '${String(relationship.type)}'.`
    );
  }
  if (!recordIds.has(relationship.sourceId)) {
    addIssue(
      issues,
      'RELATIONSHIP_SOURCE_MISSING',
      `${path}.sourceId`,
      `Source record '${relationship.sourceId}' does not exist.`
    );
  }
  if (!recordIds.has(relationship.targetId)) {
    addIssue(
      issues,
      'RELATIONSHIP_TARGET_MISSING',
      `${path}.targetId`,
      `Target record '${relationship.targetId}' does not exist.`
    );
  }
  if (relationship.sourceId === relationship.targetId) {
    addIssue(
      issues,
      'RELATIONSHIP_SELF_REFERENCE',
      path,
      'Self-referencing relationships are not allowed.'
    );
  }
  if (!isNonEmptyString(relationship.explanation)) {
    addIssue(
      issues,
      'RELATIONSHIP_EXPLANATION_REQUIRED',
      `${path}.explanation`,
      'Relationship explanation is required.'
    );
  }
  if (!['weak', 'moderate', 'strong'].includes(relationship.strength)) {
    addIssue(
      issues,
      'RELATIONSHIP_STRENGTH_INVALID',
      `${path}.strength`,
      `Unsupported relationship strength '${String(relationship.strength)}'.`
    );
  }
  const evidenceReferences = Array.isArray(relationship.evidenceReferences)
    ? relationship.evidenceReferences
    : [];
  if (!isStringArray(relationship.evidenceReferences)) {
    addIssue(
      issues,
      'RELATIONSHIP_EVIDENCE_INVALID',
      `${path}.evidenceReferences`,
      'Evidence references must contain non-empty source IDs.'
    );
  } else if (evidenceReferences.length === 0) {
    addIssue(
      issues,
      'RELATIONSHIP_EVIDENCE_REQUIRED',
      `${path}.evidenceReferences`,
      'Relationships require at least one evidence reference.'
    );
  } else if (new Set(evidenceReferences).size !== evidenceReferences.length) {
    addIssue(
      issues,
      'RELATIONSHIP_EVIDENCE_DUPLICATE',
      `${path}.evidenceReferences`,
      'Relationship evidence references must be unique.'
    );
  }
  evidenceReferences.forEach((sourceId, index) => {
    if (!sourceIds.has(sourceId)) {
      addIssue(
        issues,
        'RELATIONSHIP_EVIDENCE_MISSING',
        `${path}.evidenceReferences[${index}]`,
        `Evidence source '${sourceId}' does not exist.`
      );
    }
  });

  return { valid: issues.length === 0, issues };
};
