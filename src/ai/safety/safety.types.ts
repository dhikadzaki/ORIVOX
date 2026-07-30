import type { AiConfig } from '../config/ai-config.types.js';
import type { AiContext } from '../context/context.types.js';
import type { ParserJsonValue, ParserResult } from '../parser/parser.types.js';
import type { BuiltPrompt } from '../prompt/prompt.types.js';
import type { PipelineResult } from '../../core/requirements/pipeline.types.js';

export type SafetyStage = 'preflight' | 'postflight';

export type SafetyThreatType =
  | 'injection'
  | 'unsafe-content'
  | 'sensitive-data'
  | 'credential-exposure'
  | 'oversized-input'
  | 'oversized-output'
  | 'malformed-output'
  | 'ungrounded-claim'
  | 'conflicting-claim'
  | 'unsupported-instruction'
  | 'suspicious-pattern';

export type SafetySeverity = 'low' | 'medium' | 'high' | 'critical';

export type SafetyDisposition =
  | 'allow'
  | 'allow-with-warning'
  | 'require-review'
  | 'reject';

export type GroundingStatus =
  | 'grounded'
  | 'partially-grounded'
  | 'unverified'
  | 'conflicting'
  | 'not-applicable';

export type SafetyCertainty = 'low' | 'medium' | 'high';

export interface SafetyConfig {
  readonly enableInjectionDetection: boolean;
  readonly enableGroundingCheck: boolean;
  readonly enableContentFilter: boolean;
  readonly enableSensitiveDataDetection: boolean;
  readonly maxInputLength: number;
  readonly maxOutputLength: number;
  readonly blockedPatterns: readonly RegExp[];
  readonly allowedPatterns: readonly RegExp[];
  readonly severityThreshold: SafetySeverity;
  readonly strictMode: boolean;
}

export type SafetyConfigInput = Partial<SafetyConfig> | Partial<AiConfig['safety']>;

export interface SafetyPolicy {
  readonly dispositionBySeverity: Readonly<Record<SafetySeverity, SafetyDisposition>>;
  readonly severityRank: Readonly<Record<SafetySeverity, number>>;
}

export interface SafetyThreat {
  readonly id: string;
  readonly type: SafetyThreatType;
  readonly severity: SafetySeverity;
  readonly stage: SafetyStage;
  readonly ruleId: string;
  readonly location: string;
  readonly detail: string;
  readonly evidence?: string;
  readonly certainty?: SafetyCertainty;
}

export interface GroundingEvidence {
  readonly sourceCategory: string;
  readonly sourceId: string;
  readonly excerpt: string;
  readonly matchingRule: string;
  readonly relationship: 'supports' | 'partially-supports' | 'conflicts';
}

export interface GroundingClaimResult {
  readonly claim: string;
  readonly path: string;
  readonly status: GroundingStatus;
  readonly evidence: readonly GroundingEvidence[];
}

export interface GroundingSummary {
  readonly grounded: number;
  readonly partiallyGrounded: number;
  readonly unverified: number;
  readonly conflicting: number;
  readonly notApplicable: number;
}

export interface GroundingResult {
  readonly status: GroundingStatus;
  readonly claims: readonly GroundingClaimResult[];
  readonly summary: GroundingSummary;
  readonly threats: readonly SafetyThreat[];
}

export interface SafetyScoreBreakdown {
  readonly base: number;
  readonly threatPenalty: number;
  readonly groundingPenalty: number;
  readonly final: number;
}

export interface SafetyConfigurationSummary {
  readonly injectionDetection: boolean;
  readonly groundingCheck: boolean;
  readonly contentFilter: boolean;
  readonly sensitiveDataDetection: boolean;
  readonly maxInputLength: number;
  readonly maxOutputLength: number;
  readonly severityThreshold: SafetySeverity;
  readonly strictMode: boolean;
  readonly blockedPatternCount: number;
  readonly allowedPatternCount: number;
}

export interface SafetyReport {
  readonly passed: boolean;
  readonly disposition: SafetyDisposition;
  readonly score: number;
  readonly scoreBreakdown: SafetyScoreBreakdown;
  readonly stage: SafetyStage;
  readonly threats: readonly SafetyThreat[];
  readonly warnings: readonly string[];
  readonly groundingSummary?: GroundingSummary;
  readonly checksExecuted: readonly string[];
  readonly checksSkipped: readonly string[];
  readonly configurationSummary: SafetyConfigurationSummary;
  readonly metrics: {
    readonly inputSize: number;
    readonly outputSize: number;
    readonly threatCount: number;
  };
}

export interface SafetyCheckResult {
  readonly passed: boolean;
  readonly disposition: SafetyDisposition;
  readonly score: number;
  readonly threats: readonly SafetyThreat[];
  readonly warnings: readonly string[];
  readonly report: SafetyReport;
}

export interface PreflightSafetyInput {
  readonly userInput?: string;
  readonly context?: AiContext;
  readonly prompt?: BuiltPrompt;
  readonly config?: SafetyConfigInput;
}

export interface PreflightSafetyResult extends SafetyCheckResult {
  readonly stage: 'preflight';
}

export interface PostflightSafetyInput<T = ParserJsonValue> {
  readonly parserResult: ParserResult<T>;
  readonly deterministic?: PipelineResult;
  readonly context?: AiContext;
  readonly config?: SafetyConfigInput;
}

export interface PostflightSafetyResult extends SafetyCheckResult {
  readonly stage: 'postflight';
  readonly grounding: GroundingResult;
}

export interface SafetyEngine {
  checkPreflight(input: PreflightSafetyInput): PreflightSafetyResult;
  checkPostflight<T = ParserJsonValue>(input: PostflightSafetyInput<T>): PostflightSafetyResult;
}
