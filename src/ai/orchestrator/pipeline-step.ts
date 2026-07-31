import type { AiExecutionStepName } from './orchestrator.types.js';

export const AI_EXECUTION_STEP_ORDER = Object.freeze([
  'validate-input',
  'build-context',
  'build-prompt',
  'preflight-safety',
  'resolve-provider',
  'execute-provider',
  'parse-response',
  'postflight-safety',
  'enrich-result',
  'calculate-confidence',
  'finalize-result',
] as const satisfies readonly AiExecutionStepName[]);

export const isAiExecutionStepName = (value: unknown): value is AiExecutionStepName =>
  typeof value === 'string' && AI_EXECUTION_STEP_ORDER.includes(value as AiExecutionStepName);

export const remainingStepsAfter = (
  step: AiExecutionStepName,
  options: { readonly includeFinalize?: boolean } = {}
): readonly AiExecutionStepName[] => {
  const index = AI_EXECUTION_STEP_ORDER.indexOf(step);
  const rest = AI_EXECUTION_STEP_ORDER.slice(index + 1);
  return options.includeFinalize === true ? rest : rest.filter((name) => name !== 'finalize-result');
};
