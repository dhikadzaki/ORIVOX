import type { AiConfig } from '../config/index.js';
import type { AiConfidenceEngine, AiConfidenceOptions, AiConfidenceReport } from '../confidence/index.js';
import type { AiContextBuildResult, BuildAiContextOptions } from '../context/index.js';
import type { AiEnrichedResult, AiEnrichmentEngine } from '../enrichment/index.js';
import type { ParseAiResponseOptions, ParserResult, ResponseParser } from '../parser/index.js';
import type { AiProvider, AiProviderCapability, AiProviderRegistry, AiResponse } from '../provider/index.js';
import type { BuildPromptOptions, BuiltPrompt, PromptBuilder } from '../prompt/index.js';
import type { PostflightSafetyResult, PreflightSafetyResult, SafetyEngine } from '../safety/index.js';
import type { AiEnrichmentConfig, AiLoggingConfig, AiProviderConfigOptions, AiSafetyConfig } from '../config/ai-config.types.js';
import type { EventBus } from '../observability/events/index.js';
import type { PipelineResult } from '../../core/requirements/pipeline.types.js';

export type AiValidatedRequirementsAnalysis = PipelineResult;

export type AiExecutionMode = 'deterministic-only' | 'ai-enabled' | 'ai-required';

export type AiExecutionStatus =
  | 'completed'
  | 'completed-with-warnings'
  | 'deterministic-fallback'
  | 'rejected'
  | 'cancelled'
  | 'timed-out'
  | 'failed';

export type AiExecutionStepName =
  | 'validate-input'
  | 'build-context'
  | 'build-prompt'
  | 'preflight-safety'
  | 'resolve-provider'
  | 'execute-provider'
  | 'parse-response'
  | 'postflight-safety'
  | 'enrich-result'
  | 'calculate-confidence'
  | 'finalize-result';

export type AiExecutionStage = AiExecutionStepName;

export type AiExecutionStepStatus =
  | 'completed'
  | 'completed-with-warnings'
  | 'skipped'
  | 'failed'
  | 'rejected'
  | 'cancelled'
  | 'timed-out';

export type AiExecutionSeverity = 'info' | 'warning' | 'error';

export type SafeMetadataValue = string | number | boolean | null;

export type SafeMetadata = Readonly<Record<string, SafeMetadataValue>>;

export interface AiExecutionWarning {
  readonly code: string;
  readonly message: string;
  readonly stage?: AiExecutionStage;
  readonly severity: Exclude<AiExecutionSeverity, 'error'>;
}

export interface AiExecutionIssue {
  readonly code: string;
  readonly message: string;
  readonly stage?: AiExecutionStage;
  readonly severity: AiExecutionSeverity;
  readonly retryable: boolean;
  readonly fallbackAvailable: boolean;
  readonly metadata?: SafeMetadata;
}

export interface AiExecutionFailure extends AiExecutionIssue {
  readonly cause?: Error;
}

export interface AiExecutionStepResult {
  readonly name: AiExecutionStepName;
  readonly status: AiExecutionStepStatus;
  readonly startedAt: string;
  readonly completedAt: string;
  readonly durationMs: number;
  readonly warnings: readonly AiExecutionWarning[];
  readonly metadata: SafeMetadata;
  readonly failure?: AiExecutionFailure;
  readonly canContinue: boolean;
  readonly fallbackActivated: boolean;
}

export interface AiExecutionPolicy {
  readonly mode: AiExecutionMode;
  readonly totalTimeoutMs?: number;
  readonly requiredCapabilities: readonly AiProviderCapability[];
  readonly allowFallbackInAiEnabled: boolean;
  readonly allowReviewContinuation: boolean;
  readonly preserveEnrichedResultWithoutConfidence: boolean;
  readonly safeMetadataMaxKeys: number;
  readonly safeMetadataMaxValueLength: number;
}

export interface AiExecutionOptions {
  readonly mode?: AiExecutionMode;
  readonly timeoutMs?: number;
  readonly context?: BuildAiContextOptions;
  readonly prompt?: BuildPromptOptions;
  readonly parser?: ParseAiResponseOptions;
  readonly enrichment?: Partial<AiEnrichmentConfig>;
  readonly confidence?: AiConfidenceOptions;
  readonly policy?: Partial<Omit<AiExecutionPolicy, 'mode'>>;
}

export interface AiExecutionConfigOverrides {
  readonly provider?: Partial<AiProviderConfigOptions>;
  readonly enrichment?: Partial<AiEnrichmentConfig>;
  readonly safety?: Partial<AiSafetyConfig>;
  readonly logging?: Partial<AiLoggingConfig>;
}

export interface AiExecutionInput {
  readonly requirements: AiValidatedRequirementsAnalysis;
  readonly templateId?: string;
  readonly providerId?: string;
  readonly model?: string;
  readonly mode?: AiExecutionMode;
  readonly config?: AiExecutionConfigOverrides;
  readonly signal?: AbortSignal;
  readonly metadata?: SafeMetadata;
}

export interface AiExecutionMetadata {
  readonly executionId: string;
  readonly mode: AiExecutionMode;
  readonly providerId?: string;
  readonly model?: string;
  readonly templateId?: string;
  readonly templateVersion?: string;
  readonly safeMetadata: SafeMetadata;
}

export interface AiExecutionReport {
  readonly executionId: string;
  readonly mode: AiExecutionMode;
  readonly status: AiExecutionStatus;
  readonly startedAt: string;
  readonly completedAt: string;
  readonly durationMs: number;
  readonly providerId?: string;
  readonly model?: string;
  readonly templateId?: string;
  readonly templateVersion?: string;
  readonly steps: readonly AiExecutionStepResult[];
  readonly warnings: readonly AiExecutionWarning[];
  readonly issues: readonly AiExecutionIssue[];
  readonly fallbackActivated: boolean;
  readonly fallbackReason?: string;
  readonly cancellation: { readonly cancelled: boolean };
  readonly timeout: { readonly timedOut: boolean; readonly timeoutMs?: number };
  readonly parser?: {
    readonly success: boolean;
    readonly errorCount: number;
    readonly warningCount: number;
  };
  readonly safety?: {
    readonly preflightDisposition?: string;
    readonly postflightDisposition?: string;
    readonly postflightGroundingStatus?: string;
  };
  readonly enrichment?: {
    readonly mode: string;
    readonly activeSuggestions: number;
    readonly rejectedSuggestions: number;
  };
  readonly confidence?: {
    readonly overallScore: number;
    readonly overallLabel: string;
    readonly scoredSuggestions: number;
  };
  readonly deterministicDataPreserved: boolean;
}

export interface AiExecutionResult {
  readonly executionId: string;
  readonly status: AiExecutionStatus;
  readonly mode: AiExecutionMode;
  readonly deterministic: AiValidatedRequirementsAnalysis;
  readonly enriched?: AiEnrichedResult;
  readonly confidence?: AiConfidenceReport;
  readonly report: AiExecutionReport;
  readonly warnings: readonly AiExecutionWarning[];
  readonly issues: readonly AiExecutionIssue[];
}

export interface AiExecutionClock {
  now(): Date;
}

export interface AiExecutionDependencies {
  readonly contextBuilder: { build(requirements: AiValidatedRequirementsAnalysis, options?: BuildAiContextOptions): AiContextBuildResult };
  readonly promptBuilder: PromptBuilder;
  readonly providerRegistry: AiProviderRegistry;
  readonly parser: ResponseParser;
  readonly safety: SafetyEngine;
  readonly enrichment: AiEnrichmentEngine;
  readonly confidence: AiConfidenceEngine;
  readonly defaultConfig?: AiConfig;
  readonly clock?: AiExecutionClock;
  readonly idGenerator?: () => string;
  readonly eventBus?: EventBus;
}

export interface AiEngine {
  execute(input: AiExecutionInput, options?: AiExecutionOptions): Promise<AiExecutionResult>;
}

export interface AiPipelineArtifacts {
  context?: AiContextBuildResult;
  prompt?: BuiltPrompt;
  provider?: AiProvider;
  providerResponse?: AiResponse;
  parserResult?: ParserResult<unknown>;
  preflight?: PreflightSafetyResult;
  postflight?: PostflightSafetyResult;
  enriched?: AiEnrichedResult;
  confidence?: AiConfidenceReport;
}
