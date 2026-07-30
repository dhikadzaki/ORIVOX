export type ArchitectureIntelligenceErrorCode =
  | 'ARCHITECTURE_PROJECT_NOT_FOUND'
  | 'ARCHITECTURE_ARTIFACT_NOT_FOUND'
  | 'REQUIREMENT_INVALID'
  | 'REQUIREMENT_CONFLICT'
  | 'REQUIREMENT_AMBIGUOUS'
  | 'STAKEHOLDER_NOT_FOUND'
  | 'GOAL_CONFLICT'
  | 'CONSTRAINT_CONFLICT'
  | 'ASSUMPTION_UNVERIFIED'
  | 'EVIDENCE_INSUFFICIENT'
  | 'QUALITY_SCENARIO_INVALID'
  | 'DOMAIN_MODEL_INVALID'
  | 'ARCHITECTURE_CANDIDATE_INVALID'
  | 'NO_COMPATIBLE_ARCHITECTURE'
  | 'TRADEOFF_EVALUATION_FAILED'
  | 'DECISION_APPROVAL_REQUIRED'
  | 'BLUEPRINT_INVALID'
  | 'BLUEPRINT_INCONSISTENT'
  | 'REVIEW_FAILED'
  | 'SECURITY_MODEL_INCOMPLETE'
  | 'TECHNOLOGY_INCOMPATIBLE'
  | 'CAPACITY_ASSUMPTION_MISSING'
  | 'MIGRATION_PLAN_INVALID'
  | 'IMPLEMENTATION_PLAN_INVALID'
  | 'REPOSITORY_ANALYSIS_FAILED'
  | 'CHANGE_PROPOSAL_INVALID'
  | 'ARCHITECTURE_DRIFT_DETECTED'
  | 'KNOWLEDGE_UPDATE_REJECTED'
  | 'ARTIFACT_VERSION_CONFLICT';

export const ARCHITECTURE_INTELLIGENCE_ERROR_CODES = Object.freeze([
  'ARCHITECTURE_PROJECT_NOT_FOUND',
  'ARCHITECTURE_ARTIFACT_NOT_FOUND',
  'REQUIREMENT_INVALID',
  'REQUIREMENT_CONFLICT',
  'REQUIREMENT_AMBIGUOUS',
  'STAKEHOLDER_NOT_FOUND',
  'GOAL_CONFLICT',
  'CONSTRAINT_CONFLICT',
  'ASSUMPTION_UNVERIFIED',
  'EVIDENCE_INSUFFICIENT',
  'QUALITY_SCENARIO_INVALID',
  'DOMAIN_MODEL_INVALID',
  'ARCHITECTURE_CANDIDATE_INVALID',
  'NO_COMPATIBLE_ARCHITECTURE',
  'TRADEOFF_EVALUATION_FAILED',
  'DECISION_APPROVAL_REQUIRED',
  'BLUEPRINT_INVALID',
  'BLUEPRINT_INCONSISTENT',
  'REVIEW_FAILED',
  'SECURITY_MODEL_INCOMPLETE',
  'TECHNOLOGY_INCOMPATIBLE',
  'CAPACITY_ASSUMPTION_MISSING',
  'MIGRATION_PLAN_INVALID',
  'IMPLEMENTATION_PLAN_INVALID',
  'REPOSITORY_ANALYSIS_FAILED',
  'CHANGE_PROPOSAL_INVALID',
  'ARCHITECTURE_DRIFT_DETECTED',
  'KNOWLEDGE_UPDATE_REJECTED',
  'ARTIFACT_VERSION_CONFLICT',
] as const satisfies readonly ArchitectureIntelligenceErrorCode[]);

export const isArchitectureIntelligenceErrorCode = (value: unknown): value is ArchitectureIntelligenceErrorCode =>
  typeof value === 'string' && ARCHITECTURE_INTELLIGENCE_ERROR_CODES.includes(value as ArchitectureIntelligenceErrorCode);

export type ArchitectureIntelligenceError = Readonly<{
  code: ArchitectureIntelligenceErrorCode;
  message: string;
  retryable: boolean;
  severity: 'info' | 'warning' | 'error' | 'critical';
  details?: string;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

export type ArchitectureIntelligenceWarning = Readonly<{
  code: string;
  message: string;
  severity: 'info' | 'warning';
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

export type ArchitectureIntelligenceResult<TValue = unknown> = Readonly<{
  ok: boolean;
  value?: TValue;
  values: readonly TValue[];
  warnings: readonly ArchitectureIntelligenceWarning[];
  errors: readonly ArchitectureIntelligenceError[];
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

export const createArchitectureIntelligenceError = (
  code: ArchitectureIntelligenceErrorCode,
  message: string,
  metadata: Readonly<Record<string, string | number | boolean | null>> = Object.freeze({}),
  retryable = false,
  severity: 'error' | 'critical' = 'error',
  details?: string,
): ArchitectureIntelligenceError => Object.freeze({
  code,
  message,
  retryable,
  severity,
  details,
  metadata: Object.freeze({ ...metadata }),
});

export const createArchitectureIntelligenceWarning = (
  code: string,
  message: string,
  metadata: Readonly<Record<string, string | number | boolean | null>> = Object.freeze({}),
): ArchitectureIntelligenceWarning => Object.freeze({
  code,
  message,
  severity: 'warning',
  metadata: Object.freeze({ ...metadata }),
});

export const createArchitectureIntelligenceResult = <TValue>(
  ok: boolean,
  options?: {
    value?: TValue;
    values?: readonly TValue[];
    warnings?: readonly ArchitectureIntelligenceWarning[];
    errors?: readonly ArchitectureIntelligenceError[];
    metadata?: Readonly<Record<string, string | number | boolean | null>>;
  },
): ArchitectureIntelligenceResult<TValue> => Object.freeze({
  ok,
  value: options?.value,
  values: options?.values ?? Object.freeze([]),
  warnings: options?.warnings ?? Object.freeze([]),
  errors: options?.errors ?? Object.freeze([]),
  metadata: options?.metadata ?? Object.freeze({}),
});
