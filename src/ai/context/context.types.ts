import type { PipelineResult } from '../../core/requirements/pipeline.types.js';

export type AiContextInput = PipelineResult;

export type ContextSectionPriority = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

export const CONTEXT_SECTION_PRIORITIES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;

export type ContextSectionName =
  | 'originalInput'
  | 'goal'
  | 'functionalRequirements'
  | 'actors'
  | 'problemStatement'
  | 'stakeholders'
  | 'nonFunctionalRequirements'
  | 'businessRules'
  | 'constraints'
  | 'clarificationQuestions'
  | 'validationIssues'
  | 'entities'
  | 'assumptions'
  | 'metadata'
  | 'warnings'
  | 'notes';

export interface AiContextSection {
  readonly name: ContextSectionName;
  readonly title: string;
  readonly priority: ContextSectionPriority;
  readonly required: boolean;
  readonly content: string;
  readonly estimatedTokens: number;
}

export interface AiContextMetadata {
  readonly schemaVersion: 1;
  readonly contextVersion: 1;
  readonly sourceAnalysisId: string;
  readonly analysisStatus: string;
  readonly analysisMode: string;
  readonly aggregateConfidence: number;
  readonly validationStatus: string;
  readonly valid: boolean;
  readonly language: 'en' | 'id' | 'unknown';
  readonly timestamp: string;
  readonly counts: {
    readonly stakeholders: number;
    readonly actors: number;
    readonly functionalRequirements: number;
    readonly nonFunctionalRequirements: number;
    readonly businessRules: number;
    readonly constraints: number;
    readonly assumptions: number;
    readonly entities: number;
    readonly clarificationQuestions: number;
    readonly validationIssues: number;
  };
}

export interface AiContextValidationIssue {
  readonly code:
    | 'MISSING_GOAL'
    | 'MISSING_ACTORS'
    | 'DUPLICATE_ENTITY'
    | 'DUPLICATE_REQUIREMENT'
    | 'EMPTY_SECTION'
    | 'INVALID_PRIORITY'
    | 'INVALID_METADATA';
  readonly severity: 'INFO' | 'WARNING' | 'ERROR';
  readonly message: string;
  readonly path: string;
  readonly sectionName?: ContextSectionName;
}

export interface AiContextValidationSummary {
  readonly total: number;
  readonly errors: number;
  readonly warnings: number;
  readonly infos: number;
}

export interface AiContextValidationReport {
  readonly valid: boolean;
  readonly issues: readonly AiContextValidationIssue[];
  readonly summary: AiContextValidationSummary;
}

export interface AiContext {
  readonly schemaVersion: 1;
  readonly originalInput: string;
  readonly deterministic: {
    readonly goal: string | null;
    readonly problem: string | null;
    readonly actors: readonly string[];
    readonly stakeholders: readonly string[];
    readonly functionalRequirements: readonly string[];
    readonly nonFunctionalRequirements: readonly string[];
    readonly businessRules: readonly string[];
    readonly constraints: readonly string[];
    readonly assumptions: readonly string[];
    readonly entities: readonly string[];
  };
  readonly status: string;
  readonly clarificationQuestions: readonly {
    readonly question: string;
    readonly required: boolean;
  }[];
  readonly validationIssues: readonly {
    readonly code: string;
    readonly severity: string;
    readonly message: string;
  }[];
  readonly metadata: AiContextMetadata;
  readonly warnings: readonly string[];
  readonly sections: readonly AiContextSection[];
  readonly estimatedTokens: number;
  readonly validation: AiContextValidationReport;

  readonly memory?: readonly unknown[];
  readonly knowledge?: readonly unknown[];
  readonly history?: readonly unknown[];
}

export interface AiContextReport {
  readonly includedSections: readonly ContextSectionName[];
  readonly excludedSections: readonly ContextSectionName[];
  readonly estimatedTokens: number;
  readonly trimmedTokens: number;
  readonly warnings: readonly string[];
  readonly validationSummary: AiContextValidationSummary;
}

export interface AiContextBuildResult {
  readonly context: AiContext;
  readonly sections: readonly AiContextSection[];
  readonly tokenEstimate: number;
  readonly warnings: readonly string[];
  readonly validationReport: AiContextValidationReport;
  readonly report: AiContextReport;
}

export interface BuildAiContextOptions {
  readonly maximumTokens?: number;
}

export interface AiContextTokenBudget {
  readonly maximumTokens: number;
}

export type AiContextTrimReason = 'empty' | 'context-budget';

export interface AiContextTrimmedSection {
  readonly name: ContextSectionName;
  readonly title: string;
  readonly priority: ContextSectionPriority;
  readonly required: boolean;
  readonly originalTokens: number;
  readonly retainedTokens: number;
  readonly estimatedSavedTokens: number;
  readonly reason: AiContextTrimReason;
}

export interface AiContextTrimReport {
  readonly maximumTokens: number;
  readonly estimatedTokens: number;
  readonly usedTokens: number;
  readonly trimmedTokens: number;
  readonly removedSections: readonly AiContextTrimmedSection[];
}

export interface AiContextTrimResult {
  readonly context: AiContext;
  readonly trimReport: AiContextTrimReport;
  readonly report: AiContextReport;
  readonly warnings: readonly string[];
}

export type AiContextErrorCode =
  | 'INVALID_CONTEXT_INPUT'
  | 'INVALID_CONTEXT'
  | 'TOKEN_BUDGET_EXCEEDED';

export class AiContextError extends Error {
  readonly code: AiContextErrorCode;
  readonly path: string;
  readonly value?: unknown;

  constructor(details: {
    code: AiContextErrorCode;
    message: string;
    path: string;
    value?: unknown;
  }) {
    super(`${details.path}: ${details.message}`);
    this.name = 'AiContextError';
    this.code = details.code;
    this.path = details.path;
    this.value = details.value;
  }
}
