import { AiOrchestratorError, toAiOrchestratorError, type AiOrchestratorErrorCode } from './orchestrator-errors.js';
import { OBSERVABILITY_EVENT_NAMES } from '../observability/events/index.js';
import { assertCanRunStep } from './execution-pipeline.js';
import { addExecutionIssue, addExecutionWarning, type MutableAiExecutionContext } from './execution-context.js';
import { createStepResult } from './step-result.js';
import type { AiExecutionStepName, AiExecutionWarning, SafeMetadata } from './orchestrator.types.js';

export interface StepSuccess<T> {
  readonly value: T;
  readonly warnings?: readonly AiExecutionWarning[];
  readonly metadata?: SafeMetadata;
}

const nowIso = (): string => new Date().toISOString();

const isAbortLike = (error: unknown): boolean =>
  error instanceof Error && (error.name === 'AbortError' || /cancel|abort/iu.test(error.message));

const publishEvent = async (
  context: MutableAiExecutionContext,
  name: Parameters<NonNullable<MutableAiExecutionContext['eventScope']>['publish']>[0],
  payload: Parameters<NonNullable<MutableAiExecutionContext['eventScope']>['publish']>[1] = {},
  options?: Parameters<NonNullable<MutableAiExecutionContext['eventScope']>['publish']>[2]
): Promise<void> => {
  try {
    await context.eventScope?.publish(name, payload, options);
  } catch {
    // Observability must not control or corrupt AI execution.
  }
};

export const runExecutionStep = async <T>(
  context: MutableAiExecutionContext,
  name: AiExecutionStepName,
  action: () => Promise<StepSuccess<T>> | StepSuccess<T>,
  failureCode: AiOrchestratorErrorCode
): Promise<T> => {
  assertCanRunStep(context.executedSteps, name, context.executionId);
  context.executedSteps.add(name);
  const started = Date.now();
  const startedAt = nowIso();
  await publishEvent(context, OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, { stage: name });
  try {
    if (context.timedOut && name !== 'finalize-result') {
      throw new AiOrchestratorError({
        code: 'AI_EXECUTION_TIMEOUT',
        message: 'AI execution timed out before this step could start.',
        stage: name,
        executionId: context.executionId,
        fallbackAvailable: true,
      });
    }
    if (context.signal?.aborted === true && name !== 'finalize-result') {
      context.cancelled = true;
      throw new AiOrchestratorError({
        code: 'AI_EXECUTION_CANCELLED',
        message: 'AI execution was cancelled before this step could start.',
        stage: name,
        executionId: context.executionId,
        fallbackAvailable: true,
      });
    }
    const result = await action();
    const warnings = result.warnings ?? [];
    for (const warning of warnings) addExecutionWarning(context, warning);
    const status = warnings.length === 0 ? 'completed' : 'completed-with-warnings';
    const stepResult = createStepResult({
      name,
      status,
      startedAt,
      completedAt: nowIso(),
      durationMs: Date.now() - started,
      warnings,
      metadata: result.metadata,
      canContinue: true,
    });
    context.steps.push(stepResult);
    await publishEvent(context, OBSERVABILITY_EVENT_NAMES.STAGE_COMPLETED, {
      stage: name,
      status,
      durationMs: stepResult.durationMs,
      warningCount: warnings.length,
    });
    return result.value;
  } catch (error) {
    const orchestratorError = error instanceof AiOrchestratorError
      ? error
      : toAiOrchestratorError(error, {
          code: context.timedOut ? 'AI_EXECUTION_TIMEOUT' : context.signal?.aborted === true || isAbortLike(error) ? 'AI_EXECUTION_CANCELLED' : failureCode,
          message: error instanceof Error ? error.message : 'AI pipeline step failed.',
          stage: name,
          executionId: context.executionId,
          fallbackAvailable: true,
        });
    if (orchestratorError.code === 'AI_EXECUTION_CANCELLED') context.cancelled = true;
    if (orchestratorError.code === 'AI_EXECUTION_TIMEOUT') context.timedOut = true;
    const failure = orchestratorError.toFailure();
    addExecutionIssue(context, failure);
    const stepResult = createStepResult({
      name,
      status: orchestratorError.code === 'AI_EXECUTION_CANCELLED'
        ? 'cancelled'
        : orchestratorError.code === 'AI_EXECUTION_TIMEOUT'
          ? 'timed-out'
          : orchestratorError.code === 'AI_PREFLIGHT_REJECTED' || orchestratorError.code === 'AI_POSTFLIGHT_REJECTED'
            ? 'rejected'
            : 'failed',
      startedAt,
      completedAt: nowIso(),
      durationMs: Date.now() - started,
      failure,
      canContinue: false,
    });
    context.steps.push(stepResult);
    await publishEvent(context, OBSERVABILITY_EVENT_NAMES.STAGE_FAILED, {
      stage: name,
      code: failure.code,
      durationMs: stepResult.durationMs,
      retryable: failure.retryable,
      fallbackAvailable: failure.fallbackAvailable,
    }, { severity: orchestratorError.code === 'AI_EXECUTION_TIMEOUT' ? 'error' : 'error' });
    throw orchestratorError;
  }
};

export const skipExecutionStep = async (
  context: MutableAiExecutionContext,
  name: AiExecutionStepName,
  reason: string,
  fallbackActivated = context.fallbackActivated
): Promise<void> => {
  assertCanRunStep(context.executedSteps, name, context.executionId);
  context.executedSteps.add(name);
  const timestamp = nowIso();
  const stepResult = createStepResult({
    name,
    status: 'skipped',
    startedAt: timestamp,
    completedAt: timestamp,
    durationMs: 0,
    metadata: { reason },
    canContinue: true,
    fallbackActivated,
  });
  context.steps.push(stepResult);
  await publishEvent(context, OBSERVABILITY_EVENT_NAMES.STAGE_SKIPPED, {
    stage: name,
    reason,
    fallbackActivated,
  });
};
