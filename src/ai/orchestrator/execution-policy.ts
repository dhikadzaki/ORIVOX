import type { AiExecutionMode, AiExecutionPolicy, AiExecutionStage } from './orchestrator.types.js';
import { AiOrchestratorError } from './orchestrator-errors.js';

export const DEFAULT_AI_EXECUTION_POLICY: AiExecutionPolicy = Object.freeze({
  mode: 'ai-enabled',
  totalTimeoutMs: 60_000,
  requiredCapabilities: Object.freeze(['chat'] as const),
  allowFallbackInAiEnabled: true,
  allowReviewContinuation: false,
  preserveEnrichedResultWithoutConfidence: false,
  safeMetadataMaxKeys: 16,
  safeMetadataMaxValueLength: 256,
});

export const isAiExecutionMode = (value: unknown): value is AiExecutionMode =>
  value === 'deterministic-only' || value === 'ai-enabled' || value === 'ai-required';

export const resolveAiExecutionPolicy = (details: {
  readonly mode?: AiExecutionMode;
  readonly timeoutMs?: number;
  readonly policy?: Partial<Omit<AiExecutionPolicy, 'mode'>>;
}): AiExecutionPolicy => {
  const mode = details.mode ?? DEFAULT_AI_EXECUTION_POLICY.mode;
  if (!isAiExecutionMode(mode)) {
    throw new AiOrchestratorError({
      code: 'AI_EXECUTION_MODE_INVALID',
      message: 'AI execution mode is invalid.',
      stage: 'validate-input',
      metadata: { mode: String(mode) },
    });
  }
  const totalTimeoutMs = details.timeoutMs ?? details.policy?.totalTimeoutMs ?? DEFAULT_AI_EXECUTION_POLICY.totalTimeoutMs;
  if (totalTimeoutMs !== undefined && (!Number.isInteger(totalTimeoutMs) || totalTimeoutMs <= 0 || totalTimeoutMs > 300_000)) {
    throw new AiOrchestratorError({
      code: 'AI_EXECUTION_INPUT_INVALID',
      message: 'Execution timeout must be an integer between 1 and 300000 milliseconds.',
      stage: 'validate-input',
      metadata: { timeoutMs: String(totalTimeoutMs) },
    });
  }

  return Object.freeze({
    mode,
    ...(totalTimeoutMs === undefined ? {} : { totalTimeoutMs }),
    requiredCapabilities: Object.freeze([...(details.policy?.requiredCapabilities ?? DEFAULT_AI_EXECUTION_POLICY.requiredCapabilities)]),
    allowFallbackInAiEnabled: details.policy?.allowFallbackInAiEnabled ?? DEFAULT_AI_EXECUTION_POLICY.allowFallbackInAiEnabled,
    allowReviewContinuation: details.policy?.allowReviewContinuation ?? DEFAULT_AI_EXECUTION_POLICY.allowReviewContinuation,
    preserveEnrichedResultWithoutConfidence:
      details.policy?.preserveEnrichedResultWithoutConfidence ?? DEFAULT_AI_EXECUTION_POLICY.preserveEnrichedResultWithoutConfidence,
    safeMetadataMaxKeys: details.policy?.safeMetadataMaxKeys ?? DEFAULT_AI_EXECUTION_POLICY.safeMetadataMaxKeys,
    safeMetadataMaxValueLength: details.policy?.safeMetadataMaxValueLength ?? DEFAULT_AI_EXECUTION_POLICY.safeMetadataMaxValueLength,
  });
};

export const fallbackAllowedFor = (
  mode: AiExecutionMode,
  stage: AiExecutionStage,
  policy: AiExecutionPolicy
): boolean => {
  if (mode === 'deterministic-only') return true;
  if (mode === 'ai-required') return false;
  if (!policy.allowFallbackInAiEnabled) return false;
  return stage !== 'validate-input' && stage !== 'finalize-result';
};
