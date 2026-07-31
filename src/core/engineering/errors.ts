export type EngineeringErrorCode =
  | 'ENGINEERING_PROJECT_NOT_FOUND'
  | 'ENGINEERING_PROJECT_INVALID'
  | 'ENGINEERING_SPECIFICATION_INVALID'
  | 'ENGINEERING_PLAN_INVALID'
  | 'ENGINEERING_TASK_BLOCKED'
  | 'ENGINEERING_TASK_NOT_FOUND'
  | 'ENGINEERING_RUN_NOT_FOUND'
  | 'WORKSPACE_PREPARATION_FAILED'
  | 'SOURCE_GENERATION_FAILED'
  | 'GENERATED_CODE_INVALID'
  | 'PATCH_CONFLICT'
  | 'PATCH_STALE'
  | 'PATCH_APPLICATION_FAILED'
  | 'BUILD_FAILED'
  | 'TYPECHECK_FAILED'
  | 'LINT_FAILED'
  | 'TEST_FAILED'
  | 'TEST_FLAKY'
  | 'DEBUGGING_EXHAUSTED'
  | 'SECURITY_REVIEW_FAILED'
  | 'DEPENDENCY_REJECTED'
  | 'MIGRATION_UNSAFE'
  | 'CONTRACT_BREAKING_CHANGE'
  | 'CI_CONFIGURATION_INVALID'
  | 'RELEASE_GATE_FAILED'
  | 'DEPLOYMENT_APPROVAL_REQUIRED'
  | 'DEPLOYMENT_FAILED'
  | 'RUNTIME_VERIFICATION_FAILED'
  | 'ROLLBACK_FAILED'
  | 'REMEDIATION_EXHAUSTED'
  | 'ENGINEERING_ARTIFACT_NOT_FOUND'
  | 'CHANGE_PROPOSAL_INVALID'
  | 'REVIEW_NOT_COMPLETED'
  | 'APPROVAL_REQUIRED'
  | 'RISK_TOO_HIGH'
  | 'CAPABILITY_NOT_GRANTED'
  | 'CONTEXT_EXCEEDED'
  | 'BUDGET_EXCEEDED'
  | 'TIMEOUT_EXCEEDED';

export const ENGINEERING_ERROR_CODES = Object.freeze([
  'ENGINEERING_PROJECT_NOT_FOUND',
  'ENGINEERING_PROJECT_INVALID',
  'ENGINEERING_SPECIFICATION_INVALID',
  'ENGINEERING_PLAN_INVALID',
  'ENGINEERING_TASK_BLOCKED',
  'ENGINEERING_TASK_NOT_FOUND',
  'ENGINEERING_RUN_NOT_FOUND',
  'WORKSPACE_PREPARATION_FAILED',
  'SOURCE_GENERATION_FAILED',
  'GENERATED_CODE_INVALID',
  'PATCH_CONFLICT',
  'PATCH_STALE',
  'PATCH_APPLICATION_FAILED',
  'BUILD_FAILED',
  'TYPECHECK_FAILED',
  'LINT_FAILED',
  'TEST_FAILED',
  'TEST_FLAKY',
  'DEBUGGING_EXHAUSTED',
  'SECURITY_REVIEW_FAILED',
  'DEPENDENCY_REJECTED',
  'MIGRATION_UNSAFE',
  'CONTRACT_BREAKING_CHANGE',
  'CI_CONFIGURATION_INVALID',
  'RELEASE_GATE_FAILED',
  'DEPLOYMENT_APPROVAL_REQUIRED',
  'DEPLOYMENT_FAILED',
  'RUNTIME_VERIFICATION_FAILED',
  'ROLLBACK_FAILED',
  'REMEDIATION_EXHAUSTED',
  'ENGINEERING_ARTIFACT_NOT_FOUND',
  'CHANGE_PROPOSAL_INVALID',
  'REVIEW_NOT_COMPLETED',
  'APPROVAL_REQUIRED',
  'RISK_TOO_HIGH',
  'CAPABILITY_NOT_GRANTED',
  'CONTEXT_EXCEEDED',
  'BUDGET_EXCEEDED',
  'TIMEOUT_EXCEEDED',
] as const satisfies readonly EngineeringErrorCode[]);

export const isEngineeringErrorCode = (value: unknown): value is EngineeringErrorCode =>
  typeof value === 'string' && ENGINEERING_ERROR_CODES.includes(value as EngineeringErrorCode);

export type EngineeringError = Readonly<{
  code: EngineeringErrorCode;
  message: string;
  details?: string;
  source?: string;
  taskId?: string;
}>;

export type EngineeringWarning = Readonly<{
  code: string;
  message: string;
  source?: string;
}>;

export type EngineeringResult<T> = Readonly<{
  ok: boolean;
  value?: T;
  error?: EngineeringError;
  warnings: readonly EngineeringWarning[];
}>;

export const createEngineeringError = (code: EngineeringErrorCode, message: string, details?: string, source?: string, taskId?: string): EngineeringError =>
  Object.freeze({ code, message, ...(details !== undefined ? { details } : {}), ...(source !== undefined ? { source } : {}), ...(taskId !== undefined ? { taskId } : {}) });

export const createEngineeringWarning = (code: string, message: string, source?: string): EngineeringWarning =>
  Object.freeze({ code, message, ...(source !== undefined ? { source } : {}) });

export const createEngineeringResult = <T>(value: T, warnings: readonly EngineeringWarning[] = []): EngineeringResult<T> =>
  Object.freeze({ ok: true, value, warnings });

export const createEngineeringErrorResult = <T>(error: EngineeringError, warnings: readonly EngineeringWarning[] = []): EngineeringResult<T> =>
  Object.freeze({ ok: false, error, warnings });
