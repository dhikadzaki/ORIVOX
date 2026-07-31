import type { PipelineResult } from '../../core/requirements/pipeline.types.js';
import type { AiMessage } from '../provider/provider.types.js';

export type ValidatedRequirementsAnalysis = PipelineResult;

export type PromptMessage = AiMessage;

export type JsonValue =
  | string
  | number
  | boolean
  | null
  | readonly JsonValue[]
  | { readonly [key: string]: JsonValue };

export type JsonObject = { readonly [key: string]: JsonValue };

export type PromptSectionPriority = 0 | 1 | 2;

export const PROMPT_SECTION_PRIORITIES = [0, 1, 2] as const;

export interface PromptSection {
  readonly name: string;
  readonly priority: PromptSectionPriority;
  readonly required: boolean;
  readonly content: string;
  readonly maxTokens?: number;
}

export interface PromptTemplate {
  readonly id: string;
  readonly version: string;
  readonly description: string;
  readonly systemPrompt: string;
  readonly sections: readonly PromptSection[];
  readonly outputSchema: JsonObject;
  readonly metadata: JsonObject;
  readonly maxTokens?: number;
}

export interface PromptTemplateRegistry {
  register(template: PromptTemplate): void;
  get(id: string): PromptTemplate | undefined;
  list(): readonly PromptTemplate[];
}

export type PromptErrorCode =
  | 'INVALID_TEMPLATE'
  | 'DUPLICATE_TEMPLATE_ID'
  | 'TEMPLATE_NOT_FOUND'
  | 'TOKEN_BUDGET_EXCEEDED'
  | 'INVALID_PROMPT_INPUT';

export class PromptError extends Error {
  readonly code: PromptErrorCode;
  readonly path: string;
  readonly value?: unknown;

  constructor(details: {
    code: PromptErrorCode;
    message: string;
    path: string;
    value?: unknown;
  }) {
    super(`${details.path}: ${details.message}`);
    this.name = 'PromptError';
    this.code = details.code;
    this.path = details.path;
    this.value = details.value;
  }
}

export interface TokenBudgetOptions {
  readonly maximumContextTokens?: number;
  readonly reservedSystemTokens?: number;
  readonly reservedOutputTokens?: number;
}

export interface TokenBudget {
  readonly maximumContextTokens: number;
  readonly reservedSystemTokens: number;
  readonly reservedOutputTokens: number;
  readonly availableContextTokens: number;
  readonly sectionAllocations: Readonly<Record<string, number>>;
}

export interface TokenBudgetSection {
  readonly name: string;
  readonly priority: PromptSectionPriority;
  readonly required: boolean;
  readonly content: string;
  readonly maxTokens?: number;
}

export type PromptTrimReason =
  | 'empty'
  | 'section-max-tokens'
  | 'context-budget';

export interface PromptTrimmedSection {
  readonly name: string;
  readonly priority: PromptSectionPriority;
  readonly required: boolean;
  readonly originalTokens: number;
  readonly retainedTokens: number;
  readonly reason: PromptTrimReason;
}

export interface TokenBudgetSectionResult {
  readonly name: string;
  readonly priority: PromptSectionPriority;
  readonly required: boolean;
  readonly content: string;
  readonly originalTokens: number;
  readonly retainedTokens: number;
  readonly included: boolean;
  readonly trimmed: boolean;
  readonly reason?: PromptTrimReason;
}

export interface PromptTrimReport {
  readonly maximumContextTokens: number;
  readonly reservedSystemTokens: number;
  readonly reservedOutputTokens: number;
  readonly availableContextTokens: number;
  readonly usedContextTokens: number;
  readonly sectionAllocations: Readonly<Record<string, number>>;
  readonly trimmedSections: readonly PromptTrimmedSection[];
}

export interface TokenBudgetResult {
  readonly budget: TokenBudget;
  readonly sections: readonly TokenBudgetSectionResult[];
  readonly trimReport: PromptTrimReport;
  readonly warnings: readonly string[];
}

export interface BuildPromptOptions extends TokenBudgetOptions {
  readonly templateId?: string;
  readonly template?: PromptTemplate;
  readonly registry?: PromptTemplateRegistry;
}

export interface BuiltPrompt {
  readonly messages: readonly PromptMessage[];
  readonly estimatedTokens: number;
  readonly templateId: string;
  readonly templateVersion: string;
  readonly includedSections: readonly string[];
  readonly excludedSections: readonly string[];
  readonly warnings: readonly string[];
  readonly tokenBudget: TokenBudget;
  readonly trimReport: PromptTrimReport;
}

export interface PromptBuilder {
  build(
    analysis: ValidatedRequirementsAnalysis,
    options?: BuildPromptOptions
  ): BuiltPrompt;
}
