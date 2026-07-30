import type { AiConfig } from '../config/index.js';
import type { ExecutionEventScope } from '../observability/events/index.js';
import type {
  AiExecutionIssue,
  AiExecutionMetadata,
  AiExecutionPolicy,
  AiExecutionStepName,
  AiExecutionStepResult,
  AiExecutionWarning,
  AiValidatedRequirementsAnalysis,
  SafeMetadata,
} from './orchestrator.types.js';
import { AiOrchestratorError } from './orchestrator-errors.js';

const dangerousMetadataKeys = new Set(['__proto__', 'prototype', 'constructor']);

export interface MutableAiExecutionContext {
  readonly executionId: string;
  readonly startedAt: string;
  readonly policy: AiExecutionPolicy;
  readonly requirements: AiValidatedRequirementsAnalysis;
  readonly config: AiConfig;
  readonly signal?: AbortSignal;
  readonly eventScope?: ExecutionEventScope;
  readonly deadline?: number;
  readonly safeMetadata: SafeMetadata;
  readonly steps: AiExecutionStepResult[];
  readonly executedSteps: Set<AiExecutionStepName>;
  readonly warnings: AiExecutionWarning[];
  readonly issues: AiExecutionIssue[];
  providerId?: string;
  model?: string;
  templateId?: string;
  templateVersion?: string;
  fallbackActivated: boolean;
  fallbackReason?: string;
  cancelled: boolean;
  timedOut: boolean;
  finalized: boolean;
  fallbackEventPublished: boolean;
}

export const validateSafeMetadata = (
  metadata: SafeMetadata | undefined,
  policy: AiExecutionPolicy
): SafeMetadata => {
  if (metadata === undefined) return Object.freeze({});
  const entries = Object.entries(metadata);
  if (entries.length > policy.safeMetadataMaxKeys) {
    throw new AiOrchestratorError({
      code: 'AI_EXECUTION_INPUT_INVALID',
      message: 'Safe metadata exceeds the maximum key count.',
      stage: 'validate-input',
      metadata: { keyCount: entries.length },
    });
  }
  const safe: Record<string, string | number | boolean | null> = {};
  for (const [key, value] of entries) {
    if (dangerousMetadataKeys.has(key) || key.trim().length === 0 || key.length > 80) {
      throw new AiOrchestratorError({
        code: 'AI_EXECUTION_INPUT_INVALID',
        message: 'Safe metadata contains an invalid key.',
        stage: 'validate-input',
        metadata: { key },
      });
    }
    if (typeof value === 'string' && value.length > policy.safeMetadataMaxValueLength) {
      throw new AiOrchestratorError({
        code: 'AI_EXECUTION_INPUT_INVALID',
        message: 'Safe metadata value is too large.',
        stage: 'validate-input',
        metadata: { key },
      });
    }
    safe[key] = value;
  }
  return Object.freeze(safe);
};

export const createExecutionContext = (details: {
  readonly executionId: string;
  readonly startedAt: string;
  readonly policy: AiExecutionPolicy;
  readonly requirements: AiValidatedRequirementsAnalysis;
  readonly config: AiConfig;
  readonly signal?: AbortSignal;
  readonly eventScope?: ExecutionEventScope;
  readonly safeMetadata: SafeMetadata;
}): MutableAiExecutionContext => ({
  executionId: details.executionId,
  startedAt: details.startedAt,
  policy: details.policy,
  requirements: details.requirements,
  config: details.config,
  signal: details.signal,
  eventScope: details.eventScope,
  deadline:
    details.policy.totalTimeoutMs === undefined
      ? undefined
      : Date.now() + details.policy.totalTimeoutMs,
  safeMetadata: details.safeMetadata,
  steps: [],
  executedSteps: new Set(),
  warnings: [],
  issues: [],
  fallbackActivated: false,
  cancelled: false,
  timedOut: false,
  finalized: false,
  fallbackEventPublished: false,
});

export const executionMetadata = (context: MutableAiExecutionContext): AiExecutionMetadata =>
  Object.freeze({
    executionId: context.executionId,
    mode: context.policy.mode,
    ...(context.providerId === undefined ? {} : { providerId: context.providerId }),
    ...(context.model === undefined ? {} : { model: context.model }),
    ...(context.templateId === undefined ? {} : { templateId: context.templateId }),
    ...(context.templateVersion === undefined ? {} : { templateVersion: context.templateVersion }),
    safeMetadata: context.safeMetadata,
  });

export const addExecutionWarning = (
  context: MutableAiExecutionContext,
  warning: AiExecutionWarning
): void => {
  context.warnings.push(Object.freeze(warning));
};

export const addExecutionIssue = (
  context: MutableAiExecutionContext,
  issue: AiExecutionIssue
): void => {
  context.issues.push(Object.freeze(issue));
};
