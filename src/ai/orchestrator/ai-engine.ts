import {
  DEFAULT_AI_CONFIG,
  mergeAiConfig,
  validateAiConfig,
  type AiConfig,
} from '../config/index.js';
import { createAiConfidenceEngine } from '../confidence/index.js';
import { createAiContextBuilder } from '../context/index.js';
import { createAiEnrichmentEngine } from '../enrichment/index.js';
import { createResponseParser } from '../parser/index.js';
import { createNoopEventBus, OBSERVABILITY_EVENT_NAMES, type EventPayload, type ObservabilityEventName } from '../observability/events/index.js';
import { createAiNoopProvider, createAiProviderRegistry, AiProviderError } from '../provider/index.js';
import { createPromptBuilder, createDefaultPromptTemplateRegistry } from '../prompt/index.js';
import { createSafetyEngine } from '../safety/index.js';
import { createDeterministicFallbackResult } from './deterministic-fallback.js';
import { createExecutionContext, validateSafeMetadata } from './execution-context.js';
import { createExecutionReport } from './execution-report.js';
import { fallbackAllowedFor, resolveAiExecutionPolicy } from './execution-policy.js';
import { AiOrchestratorError, toAiOrchestratorError } from './orchestrator-errors.js';
import { AI_EXECUTION_STEP_ORDER, remainingStepsAfter } from './pipeline-step.js';
import { runExecutionStep, skipExecutionStep } from './step-runner.js';
import type {
  AiEngine,
  AiExecutionDependencies,
  AiExecutionInput,
  AiExecutionOptions,
  AiExecutionResult,
  AiExecutionStatus,
  AiExecutionWarning,
  AiPipelineArtifacts,
  SafeMetadata,
} from './orchestrator.types.js';

const nowIso = (): string => new Date().toISOString();

const randomExecutionId = (): string =>
  `ai-exec-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

const warning = (code: string, message: string, stage?: AiExecutionWarning['stage']): AiExecutionWarning =>
  Object.freeze({
    code,
    message,
    ...(stage === undefined ? {} : { stage }),
    severity: 'warning' as const,
  });

const validateRequirements = (value: unknown): void => {
  if (typeof value !== 'object' || value === null) {
    throw new AiOrchestratorError({
      code: 'AI_EXECUTION_INPUT_INVALID',
      message: 'Validated requirements result is required.',
      stage: 'validate-input',
    });
  }
  const record = value as Record<string, unknown>;
  if (typeof record.input !== 'string' || typeof record.analysis !== 'object' || record.analysis === null || typeof record.validationReport !== 'object') {
    throw new AiOrchestratorError({
      code: 'AI_EXECUTION_INPUT_INVALID',
      message: 'Execution input must contain a valid deterministic requirements pipeline result.',
      stage: 'validate-input',
    });
  }
};

const resolveConfig = (
  defaultConfig: AiConfig | undefined,
  input: AiExecutionInput
): AiConfig => {
  const withInput = mergeAiConfig(defaultConfig ?? DEFAULT_AI_CONFIG, (input.config ?? {}) as Partial<AiConfig>);
  if (input.providerId === undefined && input.model === undefined) return validateAiConfig(withInput);
  return validateAiConfig(mergeAiConfig(withInput, {
    provider: {
      ...withInput.provider,
      name: input.providerId ?? withInput.provider.name,
      ...(input.model === undefined ? {} : { model: input.model }),
    },
  }));
};

const statusFromFailure = (
  error: AiOrchestratorError,
  fallbackAllowed: boolean
): AiExecutionStatus => {
  if (error.code === 'AI_EXECUTION_CANCELLED') return 'cancelled';
  if (error.code === 'AI_EXECUTION_TIMEOUT') return fallbackAllowed ? 'deterministic-fallback' : 'timed-out';
  if (fallbackAllowed) return 'deterministic-fallback';
  if (error.code === 'AI_PREFLIGHT_REJECTED' || error.code === 'AI_POSTFLIGHT_REJECTED') return 'rejected';
  return 'failed';
};

const skipRemaining = (
  context: Parameters<typeof skipExecutionStep>[0],
  after: Parameters<typeof remainingStepsAfter>[0],
  reason: string
): Promise<void> => Promise.all(
  remainingStepsAfter(after).map((step) =>
    context.executedSteps.has(step) ? Promise.resolve() : skipExecutionStep(context, step, reason)
  )
).then(() => undefined);

const completeSkippedBeforeFinalize = (context: Parameters<typeof skipExecutionStep>[0], reason: string): Promise<void> =>
  Promise.all(
    AI_EXECUTION_STEP_ORDER
      .filter((step) => step !== 'finalize-result')
      .map((step) => context.executedSteps.has(step) ? Promise.resolve() : skipExecutionStep(context, step, reason))
  ).then(() => undefined);

const publishObservation = async (
  context: Parameters<typeof skipExecutionStep>[0],
  name: ObservabilityEventName,
  payload: EventPayload = {},
  options?: Parameters<NonNullable<Parameters<typeof skipExecutionStep>[0]['eventScope']>['publish']>[2]
): Promise<void> => {
  try {
    await context.eventScope?.publish(name, payload, options);
  } catch {
    // Observability must not control or corrupt AI execution.
  }
};

const publishFallback = async (
  context: Parameters<typeof skipExecutionStep>[0],
  reason: string,
  stage?: string
): Promise<void> => {
  if (context.fallbackEventPublished) return;
  context.fallbackEventPublished = true;
  await publishObservation(context, OBSERVABILITY_EVENT_NAMES.EXECUTION_FALLBACK_ACTIVATED, {
    reason,
    ...(stage === undefined ? {} : { stage }),
  });
};

const terminalEventName = (status: AiExecutionStatus): ObservabilityEventName => {
  if (status === 'completed') return OBSERVABILITY_EVENT_NAMES.EXECUTION_COMPLETED;
  if (status === 'completed-with-warnings' || status === 'deterministic-fallback') return OBSERVABILITY_EVENT_NAMES.EXECUTION_COMPLETED_WITH_WARNINGS;
  if (status === 'cancelled') return OBSERVABILITY_EVENT_NAMES.EXECUTION_CANCELLED;
  if (status === 'timed-out') return OBSERVABILITY_EVENT_NAMES.EXECUTION_TIMED_OUT;
  return OBSERVABILITY_EVENT_NAMES.EXECUTION_FAILED;
};

const terminalPayload = (
  status: AiExecutionStatus,
  context: Parameters<typeof skipExecutionStep>[0],
  durationMs: number
): EventPayload => ({
  status,
  durationMs,
  warningCount: context.warnings.length,
  issueCount: context.issues.length,
  ...(context.issues[0] === undefined ? {} : {
    code: context.issues[0].code,
    stage: context.issues[0].stage,
    retryable: context.issues[0].retryable,
  }),
});

const abortable = async <T>(
  promise: Promise<T>,
  signal: AbortSignal,
  onAbort: () => Error
): Promise<T> => {
  if (signal.aborted) throw onAbort();
  return await new Promise<T>((resolve, reject) => {
    const handleAbort = (): void => reject(onAbort());
    signal.addEventListener('abort', handleAbort, { once: true });
    promise.then(resolve, reject).finally(() => {
      signal.removeEventListener('abort', handleAbort);
    });
  });
};

const finalize = async (details: {
  readonly context: Parameters<typeof skipExecutionStep>[0];
  readonly status: AiExecutionStatus;
  readonly artifacts: AiPipelineArtifacts;
  readonly deterministic: AiExecutionResult['deterministic'];
  readonly fallbackReason?: string;
  readonly options?: AiExecutionOptions;
}): Promise<AiExecutionResult> => {
  if (details.context.finalized) {
    throw new AiOrchestratorError({
      code: 'AI_PIPELINE_STATE_INVALID',
      message: 'AI execution result was finalized more than once.',
      stage: 'finalize-result',
      executionId: details.context.executionId,
    });
  }
  details.context.finalized = true;
  const enriched = details.artifacts.enriched ?? createDeterministicFallbackResult({
    deterministic: details.deterministic,
    reason: details.fallbackReason ?? details.context.fallbackReason ?? '',
    enrichment: details.options?.enrichment,
    mode: details.context.policy.mode === 'deterministic-only' ? 'deterministic-only' : 'ai-fallback',
  });
  await runExecutionStep(details.context, 'finalize-result', () => ({
    value: undefined,
    metadata: { status: details.status },
  }), 'AI_EXECUTION_FAILED');
  const completedAt = nowIso();
  const report = createExecutionReport({
    context: details.context,
    status: details.status,
    completedAt,
    parserResult: details.artifacts.parserResult,
    preflight: details.artifacts.preflight,
    postflight: details.artifacts.postflight,
    enriched,
    confidence: details.artifacts.confidence,
  });
  await publishObservation(details.context, terminalEventName(details.status), terminalPayload(details.status, details.context, report.durationMs));
  details.context.eventScope?.close();
  return Object.freeze({
    executionId: details.context.executionId,
    status: details.status,
    mode: details.context.policy.mode,
    deterministic: structuredClone(details.deterministic) as AiExecutionResult['deterministic'],
    enriched,
    ...(details.artifacts.confidence === undefined ? {} : { confidence: details.artifacts.confidence }),
    report,
    warnings: report.warnings,
    issues: report.issues,
  }) as AiExecutionResult;
};

export class DefaultAiEngine implements AiEngine {
  private readonly dependencies: AiExecutionDependencies;

  constructor(dependencies: AiExecutionDependencies) {
    this.dependencies = dependencies;
  }

  async execute(input: AiExecutionInput, options: AiExecutionOptions = {}): Promise<AiExecutionResult> {
    const executionId = this.dependencies.idGenerator?.() ?? randomExecutionId();
    const startedAt = this.dependencies.clock?.now().toISOString() ?? nowIso();
    const mode = input.mode ?? options.mode;
    const policy = resolveAiExecutionPolicy({ mode, timeoutMs: options.timeoutMs, policy: options.policy });
    const deterministic = structuredClone(input.requirements);
    const config = resolveConfig(this.dependencies.defaultConfig, input);
    const eventBus = this.dependencies.eventBus ?? createNoopEventBus();
    const controller = new AbortController();
    let timedOut = false;
    const relayAbort = (): void => controller.abort();
    if (input.signal !== undefined) input.signal.addEventListener('abort', relayAbort, { once: true });
    const timeoutId = policy.totalTimeoutMs === undefined
      ? undefined
      : setTimeout(() => {
          timedOut = true;
          controller.abort();
        }, policy.totalTimeoutMs);
    const safeMetadata = validateSafeMetadata(input.metadata, policy);
    const eventScope = eventBus.createExecutionScope(executionId, {
      source: 'ai-orchestrator',
      metadata: safeMetadata,
    });
    const context = createExecutionContext({
      executionId,
      startedAt,
      policy,
      requirements: deterministic,
      config,
      signal: controller.signal,
      eventScope,
      safeMetadata,
    });
    const artifacts: AiPipelineArtifacts = {};

    try {
      await publishObservation(context, OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, {
        mode: policy.mode,
      });
      await runExecutionStep(context, 'validate-input', () => {
        validateRequirements(deterministic);
        if (input.signal?.aborted === true) {
          throw new AiOrchestratorError({
            code: 'AI_EXECUTION_CANCELLED',
            message: 'AI execution was cancelled before execution started.',
            stage: 'validate-input',
            executionId,
          });
        }
        return { value: undefined, metadata: { mode: policy.mode } };
      }, 'AI_EXECUTION_INPUT_INVALID');

      if (policy.mode === 'deterministic-only') {
        context.fallbackActivated = true;
        context.fallbackReason = 'AI execution mode is deterministic-only.';
        await publishFallback(context, context.fallbackReason, 'validate-input');
        await completeSkippedBeforeFinalize(context, context.fallbackReason);
        return await finalize({ context, status: 'completed', artifacts, deterministic, fallbackReason: context.fallbackReason, options });
      }

      artifacts.context = await runExecutionStep(context, 'build-context', () => {
        const built = this.dependencies.contextBuilder.build(deterministic, options.context);
        return {
          value: built,
          warnings: built.warnings.map((message) => warning('AI_CONTEXT_WARNING', message, 'build-context')),
          metadata: {
            estimatedTokens: built.tokenEstimate,
            includedSections: built.report.includedSections.length,
            excludedSections: built.report.excludedSections.length,
          },
        };
      }, 'AI_CONTEXT_STAGE_FAILED');

      artifacts.prompt = await runExecutionStep(context, 'build-prompt', () => {
        const built = this.dependencies.promptBuilder.build(deterministic, {
          ...options.prompt,
          ...(input.templateId === undefined ? {} : { templateId: input.templateId }),
        });
        context.templateId = built.templateId;
        context.templateVersion = built.templateVersion;
        return {
          value: built,
          warnings: built.warnings.map((message) => warning('AI_PROMPT_WARNING', message, 'build-prompt')),
          metadata: {
            templateId: built.templateId,
            templateVersion: built.templateVersion,
            estimatedTokens: built.estimatedTokens,
            includedSections: built.includedSections.length,
            excludedSections: built.excludedSections.length,
          },
        };
      }, 'AI_PROMPT_STAGE_FAILED');

      artifacts.preflight = await runExecutionStep(context, 'preflight-safety', async () => {
        if (artifacts.context === undefined || artifacts.prompt === undefined) {
          throw new AiOrchestratorError({
            code: 'AI_PIPELINE_STATE_INVALID',
            message: 'Preflight safety requires context and prompt artifacts.',
            stage: 'preflight-safety',
            executionId,
          });
        }
        await publishObservation(context, OBSERVABILITY_EVENT_NAMES.SAFETY_PREFLIGHT_STARTED, { stage: 'preflight' });
        const result = this.dependencies.safety.checkPreflight({
          userInput: deterministic.input,
          context: artifacts.context.context,
          prompt: artifacts.prompt,
          config: config.safety,
        });
        if (result.disposition === 'reject' || (result.disposition === 'require-review' && !policy.allowReviewContinuation)) {
          await publishObservation(context, OBSERVABILITY_EVENT_NAMES.SAFETY_PREFLIGHT_REJECTED, {
            stage: 'preflight',
            disposition: result.disposition,
            threatCount: result.threats.length,
          });
          throw new AiOrchestratorError({
            code: 'AI_PREFLIGHT_REJECTED',
            message: `Preflight safety disposition is ${result.disposition}.`,
            stage: 'preflight-safety',
            executionId,
            fallbackAvailable: fallbackAllowedFor(policy.mode, 'preflight-safety', policy),
            metadata: { disposition: result.disposition },
          });
        }
        await publishObservation(context, OBSERVABILITY_EVENT_NAMES.SAFETY_PREFLIGHT_COMPLETED, {
          stage: 'preflight',
          disposition: result.disposition,
          passed: result.passed,
          score: result.score,
          threatCount: result.threats.length,
        });
        return {
          value: result,
          warnings: result.warnings.map((message) => warning('AI_PREFLIGHT_WARNING', message, 'preflight-safety')),
          metadata: { disposition: result.disposition, score: result.score, threatCount: result.threats.length },
        };
      }, 'AI_PREFLIGHT_REJECTED');

      artifacts.provider = await runExecutionStep(context, 'resolve-provider', async () => {
        let provider;
        try {
          provider = this.dependencies.providerRegistry.create(config);
        } catch (error) {
          const providerError = error instanceof AiProviderError ? error : undefined;
          throw new AiOrchestratorError({
            code: 'AI_PROVIDER_NOT_FOUND',
            message: providerError?.message ?? 'AI provider could not be resolved.',
            stage: 'resolve-provider',
            executionId,
            fallbackAvailable: fallbackAllowedFor(policy.mode, 'resolve-provider', policy),
            cause: error instanceof Error ? error : undefined,
            metadata: { providerId: config.provider.name },
          });
        }
        context.providerId = provider.name;
        context.model = config.provider.model;
        if (provider.name === 'noop') {
          if (policy.mode === 'ai-required') {
            throw new AiOrchestratorError({
              code: 'AI_PROVIDER_NOT_FOUND',
              message: 'Noop provider cannot satisfy ai-required execution.',
              stage: 'resolve-provider',
              executionId,
              metadata: { providerId: 'noop' },
            });
          }
          const metadata: SafeMetadata = { providerId: provider.name, noop: true };
          await publishObservation(context, OBSERVABILITY_EVENT_NAMES.PROVIDER_RESOLVED, metadata);
          return { value: provider, metadata };
        }
        const capabilities = provider.getCapabilities();
        const unsupported = policy.requiredCapabilities.filter((capability) => !capabilities.includes(capability));
        if (unsupported.length > 0) {
          throw new AiOrchestratorError({
            code: 'AI_PROVIDER_CAPABILITY_UNSUPPORTED',
            message: 'Resolved provider does not support required AI capabilities.',
            stage: 'resolve-provider',
            executionId,
            fallbackAvailable: fallbackAllowedFor(policy.mode, 'resolve-provider', policy),
            metadata: { providerId: provider.name, unsupported: unsupported.join(',') },
          });
        }
        const metadata: SafeMetadata = { providerId: provider.name, capabilityCount: capabilities.length };
        await publishObservation(context, OBSERVABILITY_EVENT_NAMES.PROVIDER_RESOLVED, metadata);
        return { value: provider, metadata };
      }, 'AI_PROVIDER_NOT_FOUND');

      if (artifacts.provider.name === 'noop') {
        context.fallbackActivated = true;
        context.fallbackReason = 'Noop provider selected; deterministic result preserved without fake AI output.';
        await publishFallback(context, context.fallbackReason, 'resolve-provider');
        await skipRemaining(context, 'resolve-provider', context.fallbackReason);
        return await finalize({ context, status: 'deterministic-fallback', artifacts, deterministic, fallbackReason: context.fallbackReason, options });
      }

      artifacts.providerResponse = await runExecutionStep(context, 'execute-provider', async () => {
        if (artifacts.prompt === undefined || artifacts.provider === undefined) {
          throw new AiOrchestratorError({
            code: 'AI_PIPELINE_STATE_INVALID',
            message: 'Provider execution requires prompt and provider artifacts.',
            stage: 'execute-provider',
            executionId,
          });
        }
        try {
          await publishObservation(context, OBSERVABILITY_EVENT_NAMES.PROVIDER_STARTED, {
            providerId: artifacts.provider.name,
          });
          const providerPromise = artifacts.provider.chat({
            messages: [...artifacts.prompt.messages],
            config,
            signal: controller.signal,
          });
          const response = await abortable(providerPromise, controller.signal, () => new AiOrchestratorError({
            code: timedOut ? 'AI_EXECUTION_TIMEOUT' : 'AI_EXECUTION_CANCELLED',
            message: timedOut ? 'AI execution timed out during provider execution.' : 'AI execution was cancelled during provider execution.',
            stage: 'execute-provider',
            executionId,
            fallbackAvailable: timedOut ? fallbackAllowedFor(policy.mode, 'execute-provider', policy) : true,
          }));
          context.providerId = response.provider;
          context.model = response.model ?? context.model;
          await publishObservation(context, OBSERVABILITY_EVENT_NAMES.PROVIDER_COMPLETED, {
            providerId: response.provider,
            ...(response.model === undefined ? {} : { modelId: response.model }),
            ...(response.usage?.inputTokens === undefined ? {} : { inputTokens: response.usage.inputTokens }),
            ...(response.usage?.outputTokens === undefined ? {} : { outputTokens: response.usage.outputTokens }),
            ...(response.usage?.totalTokens === undefined ? {} : { totalTokens: response.usage.totalTokens }),
            ...(response.finishReason === undefined ? {} : { finishReason: response.finishReason }),
            retryCount: 0,
            success: true,
          });
          return {
            value: response,
            metadata: {
              providerId: response.provider,
              ...(response.model === undefined ? {} : { model: response.model }),
              ...(response.usage === undefined ? {} : { totalTokens: response.usage.totalTokens }),
              ...(response.finishReason === undefined ? {} : { finishReason: response.finishReason }),
            },
          };
        } catch (error) {
          if (timedOut) context.timedOut = true;
          const providerError = error instanceof AiProviderError ? error : undefined;
          await publishObservation(context, timedOut ? OBSERVABILITY_EVENT_NAMES.PROVIDER_TIMEOUT : OBSERVABILITY_EVENT_NAMES.PROVIDER_FAILED, {
            providerId: artifacts.provider.name,
            code: timedOut ? 'AI_EXECUTION_TIMEOUT' : providerError?.code ?? 'AI_PROVIDER_EXECUTION_FAILED',
            retryable: providerError?.retryable ?? false,
            timeout: timedOut,
          }, { severity: 'error' });
          throw new AiOrchestratorError({
            code: timedOut ? 'AI_EXECUTION_TIMEOUT' : providerError?.code === 'CANCELLED' || controller.signal.aborted ? 'AI_EXECUTION_CANCELLED' : 'AI_PROVIDER_EXECUTION_FAILED',
            message: timedOut ? 'AI execution timed out during provider execution.' : providerError?.message ?? 'AI provider execution failed.',
            stage: 'execute-provider',
            executionId,
            retryable: providerError?.retryable ?? false,
            fallbackAvailable: fallbackAllowedFor(policy.mode, 'execute-provider', policy),
            cause: error instanceof Error ? error : undefined,
            metadata: { providerId: artifacts.provider.name },
          });
        }
      }, 'AI_PROVIDER_EXECUTION_FAILED');

      artifacts.parserResult = await runExecutionStep(context, 'parse-response', async () => {
        if (artifacts.providerResponse === undefined) {
          throw new AiOrchestratorError({
            code: 'AI_PIPELINE_STATE_INVALID',
            message: 'Response parsing requires provider response artifact.',
            stage: 'parse-response',
            executionId,
          });
        }
        await publishObservation(context, OBSERVABILITY_EVENT_NAMES.PARSER_STARTED, {});
        const parsed = this.dependencies.parser.parse<unknown>(artifacts.providerResponse, options.parser);
        if (!parsed.success) {
          await publishObservation(context, OBSERVABILITY_EVENT_NAMES.PARSER_FAILED, {
            code: 'AI_RESPONSE_PARSE_FAILED',
            errorCount: parsed.report.errors.length,
          }, { severity: 'error' });
          throw new AiOrchestratorError({
            code: 'AI_RESPONSE_PARSE_FAILED',
            message: parsed.error ?? 'AI response parsing failed.',
            stage: 'parse-response',
            executionId,
            fallbackAvailable: fallbackAllowedFor(policy.mode, 'parse-response', policy),
          });
        }
        await publishObservation(context, OBSERVABILITY_EVENT_NAMES.PARSER_COMPLETED, {
          success: true,
          outputSizeBytes: parsed.report.outputSizeBytes,
          warningCount: parsed.report.warnings.length,
          recoveredIssueCount: parsed.report.recoveredIssues.length,
        });
        if (parsed.report.recoveredIssues.length > 0) {
          await publishObservation(context, OBSERVABILITY_EVENT_NAMES.PARSER_RECOVERED, {
            recoveredIssueCount: parsed.report.recoveredIssues.length,
          }, { severity: 'warning' });
        }
        return {
          value: parsed,
          warnings: parsed.report.warnings.map((message) => warning('AI_RESPONSE_PARSE_WARNING', message, 'parse-response')),
          metadata: { success: true, outputSizeBytes: parsed.report.outputSizeBytes },
        };
      }, 'AI_RESPONSE_PARSE_FAILED');

      artifacts.postflight = await runExecutionStep(context, 'postflight-safety', async () => {
        if (artifacts.parserResult === undefined || artifacts.context === undefined) {
          throw new AiOrchestratorError({
            code: 'AI_PIPELINE_STATE_INVALID',
            message: 'Postflight safety requires parser and context artifacts.',
            stage: 'postflight-safety',
            executionId,
          });
        }
        await publishObservation(context, OBSERVABILITY_EVENT_NAMES.SAFETY_POSTFLIGHT_STARTED, { stage: 'postflight' });
        const result = this.dependencies.safety.checkPostflight({
          parserResult: artifacts.parserResult,
          deterministic,
          context: artifacts.context.context,
          config: config.safety,
        });
        if (result.disposition === 'reject' || (result.disposition === 'require-review' && !policy.allowReviewContinuation)) {
          await publishObservation(context, OBSERVABILITY_EVENT_NAMES.SAFETY_POSTFLIGHT_REJECTED, {
            stage: 'postflight',
            disposition: result.disposition,
            threatCount: result.threats.length,
            groundingStatus: result.grounding.status,
          });
          throw new AiOrchestratorError({
            code: 'AI_POSTFLIGHT_REJECTED',
            message: `Postflight safety disposition is ${result.disposition}.`,
            stage: 'postflight-safety',
            executionId,
            fallbackAvailable: fallbackAllowedFor(policy.mode, 'postflight-safety', policy),
            metadata: { disposition: result.disposition, groundingStatus: result.grounding.status },
          });
        }
        await publishObservation(context, OBSERVABILITY_EVENT_NAMES.SAFETY_POSTFLIGHT_COMPLETED, {
          stage: 'postflight',
          disposition: result.disposition,
          passed: result.passed,
          score: result.score,
          threatCount: result.threats.length,
          groundingStatus: result.grounding.status,
        });
        return {
          value: result,
          warnings: result.warnings.map((message) => warning('AI_POSTFLIGHT_WARNING', message, 'postflight-safety')),
          metadata: { disposition: result.disposition, groundingStatus: result.grounding.status, threatCount: result.threats.length },
        };
      }, 'AI_POSTFLIGHT_REJECTED');

      artifacts.enriched = await runExecutionStep(context, 'enrich-result', async () => {
        if (artifacts.parserResult === undefined || artifacts.postflight === undefined || artifacts.context === undefined) {
          throw new AiOrchestratorError({
            code: 'AI_PIPELINE_STATE_INVALID',
            message: 'Enrichment requires parser, postflight safety, and context artifacts.',
            stage: 'enrich-result',
            executionId,
          });
        }
        await publishObservation(context, OBSERVABILITY_EVENT_NAMES.ENRICHMENT_STARTED, {});
        let enriched;
        try {
          enriched = this.dependencies.enrichment.enrich({
            deterministic,
            parserResult: artifacts.parserResult,
            safety: artifacts.postflight,
            context: artifacts.context.context,
            config: options.enrichment ?? config.enrichment,
          });
        } catch (error) {
          await publishObservation(context, OBSERVABILITY_EVENT_NAMES.ENRICHMENT_FAILED, {
            code: error instanceof Error ? error.name : 'AI_ENRICHMENT_STAGE_FAILED',
          }, { severity: 'error' });
          throw error;
        }
        await publishObservation(context, OBSERVABILITY_EVENT_NAMES.ENRICHMENT_COMPLETED, {
          mode: enriched.enrichmentMode,
          activeSuggestions: enriched.aiSuggestions.length,
          rejectedSuggestions: enriched.report.rejectedSuggestions,
        });
        return {
          value: enriched,
          warnings: enriched.warnings.map((message) => warning('AI_ENRICHMENT_WARNING', message, 'enrich-result')),
          metadata: { activeSuggestions: enriched.aiSuggestions.length, mode: enriched.enrichmentMode },
        };
      }, 'AI_ENRICHMENT_STAGE_FAILED');

      artifacts.confidence = await runExecutionStep(context, 'calculate-confidence', async () => {
        if (artifacts.enriched === undefined) {
          throw new AiOrchestratorError({
            code: 'AI_PIPELINE_STATE_INVALID',
            message: 'Confidence calculation requires enrichment artifact.',
            stage: 'calculate-confidence',
            executionId,
          });
        }
        await publishObservation(context, OBSERVABILITY_EVENT_NAMES.CONFIDENCE_STARTED, {});
        let confidence;
        try {
          confidence = this.dependencies.confidence.score({
            enrichedResult: artifacts.enriched,
            parserResult: artifacts.parserResult,
            safety: artifacts.postflight,
            options: options.confidence,
          });
        } catch (error) {
          await publishObservation(context, OBSERVABILITY_EVENT_NAMES.CONFIDENCE_FAILED, {
            code: error instanceof Error ? error.name : 'AI_CONFIDENCE_STAGE_FAILED',
          }, { severity: 'error' });
          throw error;
        }
        artifacts.enriched = { ...artifacts.enriched, confidenceReport: confidence };
        await publishObservation(context, OBSERVABILITY_EVENT_NAMES.CONFIDENCE_COMPLETED, {
          overallScore: confidence.overallScore,
          overallLabel: confidence.overallLabel,
          scoredSuggestions: confidence.summary.scoredSuggestions,
        });
        return {
          value: confidence,
          warnings: confidence.warnings.map((item) => warning(item.code, item.message, 'calculate-confidence')),
          metadata: { overallScore: confidence.overallScore, overallLabel: confidence.overallLabel },
        };
      }, 'AI_CONFIDENCE_STAGE_FAILED');

      const status: AiExecutionStatus = context.warnings.length === 0 ? 'completed' : 'completed-with-warnings';
      return await finalize({ context, status, artifacts, deterministic, options });
    } catch (error) {
      const orchestratorError = error instanceof AiOrchestratorError
        ? error
        : toAiOrchestratorError(error, {
            code: 'AI_EXECUTION_FAILED',
            message: 'AI execution failed.',
            stage: 'finalize-result',
            executionId,
          });
      const lastStep = orchestratorError.stage;
      const fallbackAllowed = fallbackAllowedFor(policy.mode, lastStep, policy) && orchestratorError.code !== 'AI_EXECUTION_CANCELLED';
      const status = statusFromFailure(orchestratorError, fallbackAllowed);
      if (fallbackAllowed && status === 'deterministic-fallback') {
        context.fallbackActivated = true;
        context.fallbackReason = orchestratorError.message;
        await publishFallback(context, context.fallbackReason, lastStep);
      }
      if (orchestratorError.code === 'AI_EXECUTION_CANCELLED') context.cancelled = true;
      if (orchestratorError.code === 'AI_EXECUTION_TIMEOUT') context.timedOut = true;
      await skipRemaining(context, lastStep, context.fallbackReason ?? orchestratorError.message);
      return await finalize({ context, status, artifacts, deterministic, fallbackReason: context.fallbackReason ?? orchestratorError.message, options });
    } finally {
      if (timeoutId !== undefined) clearTimeout(timeoutId);
      if (input.signal !== undefined) input.signal.removeEventListener('abort', relayAbort);
    }
  }
}

export const createAiEngine = (dependencies: AiExecutionDependencies): AiEngine =>
  new DefaultAiEngine(dependencies);

export const createDefaultAiEngine = (
  overrides: Partial<AiExecutionDependencies> = {}
): AiEngine => {
  const promptRegistry = createDefaultPromptTemplateRegistry();
  const providerRegistry = overrides.providerRegistry ?? createAiProviderRegistry();
  if (overrides.providerRegistry === undefined) {
    providerRegistry.register({
      name: 'noop',
      description: 'No external AI provider; deterministic fallback only.',
      capabilities: [],
      factory: createAiNoopProvider,
    });
  }
  return createAiEngine({
    contextBuilder: overrides.contextBuilder ?? createAiContextBuilder(),
    promptBuilder: overrides.promptBuilder ?? createPromptBuilder({ registry: promptRegistry }),
    providerRegistry,
    parser: overrides.parser ?? createResponseParser(),
    safety: overrides.safety ?? createSafetyEngine(),
    enrichment: overrides.enrichment ?? createAiEnrichmentEngine(),
    confidence: overrides.confidence ?? createAiConfidenceEngine(),
    ...(overrides.defaultConfig === undefined ? {} : { defaultConfig: overrides.defaultConfig }),
    ...(overrides.clock === undefined ? {} : { clock: overrides.clock }),
    ...(overrides.idGenerator === undefined ? {} : { idGenerator: overrides.idGenerator }),
    ...(overrides.eventBus === undefined ? {} : { eventBus: overrides.eventBus }),
  });
};
