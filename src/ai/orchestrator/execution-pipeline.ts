import { AiOrchestratorError } from './orchestrator-errors.js';
import { AI_EXECUTION_STEP_ORDER } from './pipeline-step.js';
import type { AiExecutionStepName } from './orchestrator.types.js';

const requiredPreviousStep = (step: AiExecutionStepName): AiExecutionStepName | undefined => {
  const index = AI_EXECUTION_STEP_ORDER.indexOf(step);
  if (index <= 0) return undefined;
  return AI_EXECUTION_STEP_ORDER[index - 1];
};

export const assertCanRunStep = (
  completedOrSkippedSteps: ReadonlySet<AiExecutionStepName>,
  nextStep: AiExecutionStepName,
  executionId?: string
): void => {
  if (completedOrSkippedSteps.has(nextStep)) {
    throw new AiOrchestratorError({
      code: 'AI_PIPELINE_STATE_INVALID',
      message: `Pipeline step '${nextStep}' cannot execute more than once.`,
      stage: nextStep,
      executionId,
    });
  }
  const previous = requiredPreviousStep(nextStep);
  if (previous !== undefined && !completedOrSkippedSteps.has(previous)) {
    throw new AiOrchestratorError({
      code: 'AI_PIPELINE_STATE_INVALID',
      message: `Pipeline step '${nextStep}' cannot execute before '${previous}'.`,
      stage: nextStep,
      executionId,
      metadata: { requiredPreviousStep: previous },
    });
  }
};
