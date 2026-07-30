export const STAKEHOLDER_GOAL_SCHEMA_VERSION = '1.0';

export type StakeholderRole = 'sponsor' | 'product_owner' | 'architect' | 'developer' | 'tester' | 'operator' | 'security_officer' | 'compliance_officer' | 'end_user' | 'customer' | 'regulator' | 'vendor' | 'other';

export const STAKEHOLDER_ROLES = Object.freeze([
  'sponsor', 'product_owner', 'architect', 'developer', 'tester', 'operator',
  'security_officer', 'compliance_officer', 'end_user', 'customer', 'regulator', 'vendor', 'other',
] as const satisfies readonly StakeholderRole[]);

export type InfluenceLevel = 'high' | 'medium' | 'low';
export type ResponsibilityArea = 'business' | 'technical' | 'security' | 'operations' | 'compliance' | 'user_experience';

export type GoalType = 'business' | 'technical' | 'quality' | 'security' | 'compliance' | 'operational' | 'migration' | 'innovation';
export type GoalPriority = 'critical' | 'high' | 'medium' | 'low' | 'nice_to_have';

export type DesiredOutcome = Readonly<{
  description: string;
  measurable: boolean;
  measurementCriteria?: string;
}>;

export type SuccessCriterion = Readonly<{
  description: string;
  verificationMethod: 'test' | 'review' | 'measurement' | 'demonstration' | 'inspection';
  acceptanceThreshold?: string;
}>;

export type GoalRelationType = 'supports' | 'conflicts_with' | 'depends_on' | 'refines';

export type ConcernCategory = 'cost' | 'timeline' | 'quality' | 'security' | 'compliance' | 'scalability' | 'maintainability' | 'usability' | 'reliability' | 'performance';

export const CONCERN_CATEGORIES = Object.freeze([
  'cost', 'timeline', 'quality', 'security', 'compliance', 'scalability',
  'maintainability', 'usability', 'reliability', 'performance',
] as const satisfies readonly ConcernCategory[]);

export type Stakeholder = Readonly<{
  schemaVersion: typeof STAKEHOLDER_GOAL_SCHEMA_VERSION;
  stakeholderId: string;
  projectId: string;
  name: string;
  role: StakeholderRole;
  influence: InfluenceLevel;
  responsibility: readonly ResponsibilityArea[];
  concerns: readonly ConcernCategory[];
  contactRef?: string;
  tags: readonly string[];
  version: number;
  createdAt: string;
  updatedAt: string;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

export type Goal = Readonly<{
  schemaVersion: typeof STAKEHOLDER_GOAL_SCHEMA_VERSION;
  goalId: string;
  projectId: string;
  name: string;
  description: string;
  type: GoalType;
  priority: GoalPriority;
  desiredOutcomes: readonly DesiredOutcome[];
  successCriteria: readonly SuccessCriterion[];
  relations: readonly GoalRelation[];
  stakeholderIds: readonly string[];
  requirementCandidateIds: readonly string[];
  tags: readonly string[];
  version: number;
  createdAt: string;
  updatedAt: string;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

export type GoalRelation = Readonly<{
  relationType: GoalRelationType;
  targetGoalId: string;
  description: string;
}>;

export type StakeholderConcernMapping = Readonly<{
  stakeholderId: string;
  concern: ConcernCategory;
  qualityAttributeIds: readonly string[];
}>;

export type MissingStakeholderDetection = Readonly<{
  detectedRole: StakeholderRole;
  reason: string;
  confidence: number;
}>;

export type ConflictingGoalDetection = Readonly<{
  goalIdA: string;
  goalIdB: string;
  conflictDescription: string;
  severity: 'high' | 'medium' | 'low';
}>;

export const createStakeholderRelation = (relationType: GoalRelationType, targetGoalId: string, description: string = ''): GoalRelation =>
  Object.freeze({ relationType, targetGoalId, description });

const sanitizeSegment = (value: string): string => {
  const normalized = value.trim().toLowerCase().replace(/[^a-z0-9]+/gu, '.').replace(/^\.+|\.+$/gu, '');
  return normalized.length > 0 ? normalized : 'ref';
};

export const deterministicStakeholderId = (projectId: string, role: StakeholderRole, index: number): string =>
  `stakeholder.${sanitizeSegment(projectId)}.${sanitizeSegment(role)}.${index.toString().padStart(3, '0')}`;

export const deterministicGoalId = (projectId: string, name: string): string =>
  `goal.${sanitizeSegment(projectId)}.${sanitizeSegment(name)}`;
