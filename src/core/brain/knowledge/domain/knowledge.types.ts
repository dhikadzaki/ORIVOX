export type KnowledgeStatus =
  | 'draft'
  | 'needs-review'
  | 'disputed'
  | 'deprecated'
  | 'verified';

export type KnowledgeType =
  | 'architecture-foundation'
  | 'architecture-style'
  | 'design-pattern'
  | 'quality-attribute'
  | 'distributed-systems-concept'
  | 'data-architecture-concept'
  | 'api-integration-concept'
  | 'security-architecture-concept'
  | 'cloud-infrastructure-concept'
  | 'devops-delivery-concept'
  | 'observability-concept'
  | 'architecture-documentation'
  | 'domain-driven-design-concept'
  | 'architecture-governance'
  | 'technology'
  | 'domain-knowledge';

export type KnowledgeSourceType =
  | 'standard'
  | 'book'
  | 'paper'
  | 'specification'
  | 'official-documentation'
  | 'architecture-organization';

export type KnowledgeRelationshipType =
  | 'requires'
  | 'supports'
  | 'improves'
  | 'reduces'
  | 'conflicts_with'
  | 'alternative_to'
  | 'often_used_with'
  | 'specialization_of'
  | 'part_of'
  | 'applies_to'
  | 'mitigates'
  | 'introduces_risk'
  | 'impacts'
  | 'constrained_by'
  | 'implemented_by'
  | 'related_to';

export interface KnowledgeSource {
  id: string;
  title: string;
  authors: string[];
  organization?: string;
  sourceType: KnowledgeSourceType;
  publicationDate?: string;
  url?: string;
  identifier?: string;
  reviewedAt: string;
}

export interface KnowledgeSourceReference {
  sourceId: string;
  supportedClaims: string[];
}

export interface QualityAttributeScenario {
  source: string;
  stimulus: string;
  environment: string;
  artifact: string;
  response: string;
  responseMeasure: string;
}

export interface TechnologyKnowledgeProfile {
  category: string;
  capabilities: string[];
  strengths: string[];
  limitations: string[];
  commonUseCases: string[];
  operationalComplexity: 'low' | 'medium' | 'high';
  scalingModel: string;
  consistencyModel: string;
  deploymentModel: string;
  licensingCategory: string;
  maturity: 'emerging' | 'established' | 'mature' | 'declining';
  ecosystem: string[];
  integrationRelationships: string[];
  incompatibleAssumptions: string[];
}

export interface DomainKnowledgeProfile {
  businessConcepts: string[];
  commonWorkflows: string[];
  typicalActors: string[];
  criticalData: string[];
  qualityAttributePriorities: string[];
  typicalIntegrations: string[];
  commonRisks: string[];
  regulatoryConsiderations: string[];
  architecturalImplications: string[];
  unresolvedJurisdictionRequirements: string[];
}

export interface KnowledgeRecord {
  id: string;
  type: KnowledgeType;
  name: string;
  summary: string;
  description: string;
  status: KnowledgeStatus;
  version: string;
  packageId: string;
  taxonomyIds: string[];
  tags: string[];
  contexts: string[];
  forces: string[];
  benefits: string[];
  liabilities: string[];
  risks: string[];
  contraindications: string[];
  alternatives: string[];
  qualityAttributes: string[];
  qualityAttributeScenarios?: QualityAttributeScenario[];
  technologyProfile?: TechnologyKnowledgeProfile;
  domainProfile?: DomainKnowledgeProfile;
  relationshipIds: string[];
  sources: KnowledgeSourceReference[];
  disagreements: string[];
  lastReviewedAt: string;
}

export interface KnowledgeRelationship {
  id: string;
  sourceId: string;
  type: KnowledgeRelationshipType;
  targetId: string;
  explanation: string;
  strength: 'weak' | 'moderate' | 'strong';
  evidenceReferences: string[];
}

export interface KnowledgeQuery {
  id?: string;
  text?: string;
  types?: KnowledgeType[];
  tags?: string[];
  packageIds?: string[];
  statuses?: KnowledgeStatus[];
  limit?: number;
}

export interface KnowledgeSearchResult {
  record: KnowledgeRecord;
  score: number;
  matchedFields: string[];
}

export interface RelationshipQuery {
  recordId: string;
  types?: KnowledgeRelationshipType[];
  direction?: 'outgoing' | 'incoming' | 'both';
  depth?: number;
}

export interface RelationshipTraversal {
  relationship: KnowledgeRelationship;
  record: KnowledgeRecord;
  depth: number;
}
