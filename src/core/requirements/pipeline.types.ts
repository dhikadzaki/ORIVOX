import type { RequirementsAnalysis } from './requirements.types.js';
import type { EnrichedClarificationQuestion } from './clarification.types.js';
import type { ValidationReport } from './validation.types.js';

// ─── Pipeline Stage ──────────────────────────────

export type PipelineStage =
  | 'input'
  | 'analysis'
  | 'clarification'
  | 'validation'
  | 'complete';

// ─── Pipeline Event ──────────────────────────────

export interface PipelineEvent {
  stage: PipelineStage;
  status: 'started' | 'completed' | 'failed';
  timestamp: string;
  durationMs?: number;
  error?: string;
}

// ─── Pipeline Trace ──────────────────────────────

export interface PipelineTrace {
  events: PipelineEvent[];
  totalDurationMs: number;
}

// ─── Pipeline Configuration ──────────────────────

export interface PipelineConfig {
  analysis?: {
    inferenceConfidence?: number;
  };
  clarification?: {
    maxQuestions?: number;
    maxQuestionsPerCategory?: number;
    minimumPriority?: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
    includeOptional?: boolean;
  };
  validation?: {
    enableWarnings?: boolean;
    enableInfos?: boolean;
    stopOnCritical?: boolean;
    maxIssues?: number;
  };
}

export const DEFAULT_PIPELINE_CONFIG: PipelineConfig = {
  analysis: { inferenceConfidence: 0.7 },
  clarification: { maxQuestions: 20, maxQuestionsPerCategory: 5, minimumPriority: 'LOW', includeOptional: true },
  validation: { enableWarnings: true, enableInfos: true, maxIssues: 100 },
};

// ─── Pipeline Result ─────────────────────────────

export interface PipelineResult {
  input: string;
  analysis: RequirementsAnalysis;
  clarificationQuestions: EnrichedClarificationQuestion[];
  validationReport: ValidationReport;
  trace: PipelineTrace;
  valid: boolean;
}

// ─── Pipeline Error ──────────────────────────────

export class PipelineError extends Error {
  readonly stage: PipelineStage;
  readonly cause?: Error;

  constructor(message: string, stage: PipelineStage, cause?: Error) {
    super(message);
    this.name = 'PipelineError';
    this.stage = stage;
    this.cause = cause;
  }
}
