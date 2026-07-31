export const CONSTRAINT_EVIDENCE_SCHEMA_VERSION = '1.0';

export type ConstraintType =
  | 'BUDGET' | 'TIMELINE' | 'TECHNOLOGY' | 'PLATFORM' | 'REGULATORY' | 'ORGANIZATIONAL'
  | 'SECURITY' | 'DATA' | 'NETWORK' | 'COMPATIBILITY' | 'VENDOR' | 'SKILL'
  | 'LEGACY' | 'GEOGRAPHIC' | 'OPERATIONAL';

export const CONSTRAINT_TYPES = Object.freeze([
  'BUDGET', 'TIMELINE', 'TECHNOLOGY', 'PLATFORM', 'REGULATORY', 'ORGANIZATIONAL',
  'SECURITY', 'DATA', 'NETWORK', 'COMPATIBILITY', 'VENDOR', 'SKILL',
  'LEGACY', 'GEOGRAPHIC', 'OPERATIONAL',
] as const satisfies readonly ConstraintType[]);

export type ValidationStatus = 'unverified' | 'verified' | 'disputed' | 'superseded';
export type EvidenceStrength = 'strong' | 'moderate' | 'weak' | 'insufficient';
export type AssumptionExpiration = 'permanent' | 'temporary' | 'milestone_bound' | 'verified_bound';

export type Constraint = Readonly<{
  schemaVersion: typeof CONSTRAINT_EVIDENCE_SCHEMA_VERSION;
  constraintId: string;
  projectId: string;
  type: ConstraintType;
  description: string;
  source: string;
  impact: string;
  verificationStatus: ValidationStatus;
  relatedRequirementIds: readonly string[];
  tags: readonly string[];
  version: number;
  createdAt: string;
  updatedAt: string;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

export type Assumption = Readonly<{
  schemaVersion: typeof CONSTRAINT_EVIDENCE_SCHEMA_VERSION;
  assumptionId: string;
  projectId: string;
  description: string;
  hypothesis: string;
  expirationType: AssumptionExpiration;
  expiresAt?: string;
  verificationStatus: ValidationStatus;
  evidenceIds: readonly string[];
  decisionIds: readonly string[];
  tags: readonly string[];
  version: number;
  createdAt: string;
  updatedAt: string;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

export type Evidence = Readonly<{
  schemaVersion: typeof CONSTRAINT_EVIDENCE_SCHEMA_VERSION;
  evidenceId: string;
  projectId: string;
  description: string;
  sourceType: string;
  sourceRef?: string;
  strength: EvidenceStrength;
  verificationStatus: ValidationStatus;
  tags: readonly string[];
  version: number;
  createdAt: string;
  updatedAt: string;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

export type Hypothesis = Readonly<{
  hypothesisId: string;
  assumptionId: string;
  description: string;
  prediction: string;
  validationCriteria: string;
  status: 'proposed' | 'confirmed' | 'rejected' | 'inconclusive';
  evidenceIds: readonly string[];
}>;

export const CONSTRAINT_TYPES_LIST = CONSTRAINT_TYPES;

const sanitizeSegment = (value: string): string => {
  const normalized = value.trim().toLowerCase().replace(/[^a-z0-9]+/gu, '.').replace(/^\.+|\.+$/gu, '');
  return normalized.length > 0 ? normalized : 'ref';
};

export const deterministicConstraintId = (projectId: string, type: ConstraintType, index: number): string =>
  `constraint.${sanitizeSegment(projectId)}.${sanitizeSegment(type)}.${index.toString().padStart(3, '0')}`;

export const deterministicAssumptionId = (projectId: string, index: number): string =>
  `assumption.${sanitizeSegment(projectId)}.${index.toString().padStart(3, '0')}`;

export const deterministicEvidenceId = (projectId: string, index: number): string =>
  `evidence.${sanitizeSegment(projectId)}.${index.toString().padStart(3, '0')}`;
