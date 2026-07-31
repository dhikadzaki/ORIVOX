import type {
  AiExecutionFailure,
  AiExecutionStepName,
  AiExecutionStepResult,
  AiExecutionStepStatus,
  AiExecutionWarning,
  SafeMetadata,
} from './orchestrator.types.js';

export const createStepResult = (details: {
  readonly name: AiExecutionStepName;
  readonly status: AiExecutionStepStatus;
  readonly startedAt: string;
  readonly completedAt: string;
  readonly durationMs: number;
  readonly warnings?: readonly AiExecutionWarning[];
  readonly metadata?: SafeMetadata;
  readonly failure?: AiExecutionFailure;
  readonly canContinue: boolean;
  readonly fallbackActivated?: boolean;
}): AiExecutionStepResult =>
  Object.freeze({
    name: details.name,
    status: details.status,
    startedAt: details.startedAt,
    completedAt: details.completedAt,
    durationMs: Math.max(0, details.durationMs),
    warnings: Object.freeze([...(details.warnings ?? [])]),
    metadata: Object.freeze({ ...(details.metadata ?? {}) }),
    ...(details.failure === undefined ? {} : { failure: details.failure }),
    canContinue: details.canContinue,
    fallbackActivated: details.fallbackActivated ?? false,
  });
