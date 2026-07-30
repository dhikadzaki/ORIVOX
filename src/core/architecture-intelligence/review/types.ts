export const REVIEW_SCHEMA_VERSION = '1.0';

export type FindingSeverity = 'critical' | 'high' | 'medium' | 'low' | 'info';

export const FINDING_SEVERITIES = Object.freeze([
  'critical',
  'high',
  'medium',
  'low',
  'info',
] as const satisfies readonly FindingSeverity[]);

export const isFindingSeverity = (value: unknown): value is FindingSeverity =>
  typeof value === 'string' && FINDING_SEVERITIES.includes(value as FindingSeverity);

export type ReviewCategory =
  | 'COMPLETENESS'
  | 'CONSISTENCY'
  | 'FEASIBILITY'
  | 'SECURITY'
  | 'SCALABILITY'
  | 'RELIABILITY'
  | 'MAINTAINABILITY'
  | 'OPERABILITY'
  | 'COMPLIANCE'
  | 'COST'
  | 'MIGRATION'
  | 'IMPLEMENTABILITY';

export const REVIEW_CATEGORIES = Object.freeze([
  'COMPLETENESS',
  'CONSISTENCY',
  'FEASIBILITY',
  'SECURITY',
  'SCALABILITY',
  'RELIABILITY',
  'MAINTAINABILITY',
  'OPERABILITY',
  'COMPLIANCE',
  'COST',
  'MIGRATION',
  'IMPLEMENTABILITY',
] as const satisfies readonly ReviewCategory[]);

export const isReviewCategory = (value: unknown): value is ReviewCategory =>
  typeof value === 'string' && REVIEW_CATEGORIES.includes(value as ReviewCategory);

export type ReviewStatus = 'pending' | 'in_progress' | 'completed' | 'appealed' | 'accepted';

export const REVIEW_STATUSES = Object.freeze([
  'pending',
  'in_progress',
  'completed',
  'appealed',
  'accepted',
] as const satisfies readonly ReviewStatus[]);

export type FindingResolution = 'unresolved' | 'accepted' | 'mitigated' | 'fixed' | 'wont_fix';

export const FINDING_RESOLUTIONS = Object.freeze([
  'unresolved',
  'accepted',
  'mitigated',
  'fixed',
  'wont_fix',
] as const satisfies readonly FindingResolution[]);

export type ReviewFinding = Readonly<{
  id: string;
  reviewId: string;
  description: string;
  severity: FindingSeverity;
  category: ReviewCategory;
  confidence: number;
  evidence: string;
  location: string;
  resolution: FindingResolution;
  resolvedAt?: string;
  resolvedBy?: string;
  createdAt: string;
}>;

export type DuplicateFinding = Readonly<{
  findingId: string;
  duplicateOf: string;
  similarity: number;
  reason: string;
}>;

export type AcceptedRisk = Readonly<{
  findingId: string;
  acceptedBy: string;
  reason: string;
  impact: string;
  contingency: string;
  acceptedAt: string;
  expiresAt?: string;
}>;

export type ReviewComparison = Readonly<{
  reviewId: string;
  baselineReviewId: string;
  newFindings: readonly string[];
  resolvedFindings: readonly string[];
  regressedFindings: readonly string[];
  unchangedFindings: readonly string[];
}>;

export type ReviewRegression = Readonly<{
  findingId: string;
  description: string;
  previousResolution: FindingResolution;
  currentSeverity: FindingSeverity;
  detectedAt: string;
}>;

export type Review = Readonly<{
  schemaVersion: typeof REVIEW_SCHEMA_VERSION;
  id: string;
  projectId: string;
  artifactId: string;
  reviewer: string;
  category: ReviewCategory;
  findings: readonly ReviewFinding[];
  status: ReviewStatus;
  summary: string;
  duplicateFindings: readonly DuplicateFinding[];
  acceptedRisks: readonly AcceptedRisk[];
  regressions: readonly ReviewRegression[];
  tags: readonly string[];
  version: number;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

const sanitizeSegment = (value: string): string => {
  const normalized = value.trim().toLowerCase().replace(/[^a-z0-9]+/gu, '.').replace(/^\.+|\.+$/gu, '');
  return normalized.length > 0 ? normalized : 'ref';
};

export const deterministicReviewId = (projectId: string, artifactId: string, index: number): string =>
  `review.${sanitizeSegment(projectId)}.${sanitizeSegment(artifactId)}.${index.toString().padStart(4, '0')}`;

export const deterministicFindingId = (reviewId: string, index: number): string =>
  `review.finding.${sanitizeSegment(reviewId)}.${index.toString().padStart(3, '0')}`;
