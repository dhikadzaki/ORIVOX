import { analyzeRequirementsDeterministically } from './deterministic-analyzer.js';
import { generateClarificationQuestions } from './clarification-engine.js';
import { runValidationPipeline } from './validation-engine.js';
import type { PipelineConfig, PipelineEvent, PipelineResult, PipelineTrace } from './pipeline.types.js';
import { DEFAULT_PIPELINE_CONFIG, PipelineError } from './pipeline.types.js';
import { validateRequirementsInput } from './requirements-validator.js';

// ─── Timer ───────────────────────────────────────

const timestamp = (): string => new Date().toISOString();

const event = (
  stage: PipelineEvent['stage'],
  status: PipelineEvent['status'],
  durationMs?: number,
  error?: string
): PipelineEvent => ({
  stage,
  status,
  timestamp: timestamp(),
  ...(durationMs !== undefined ? { durationMs } : {}),
  ...(error !== undefined ? { error } : {}),
});

// ─── Pipeline ────────────────────────────────────

export const runRequirementsPipeline = (
  input: string,
  config: PipelineConfig = {}
): PipelineResult => {
  const mergedConfig: PipelineConfig = {
    analysis: { ...DEFAULT_PIPELINE_CONFIG.analysis, ...config.analysis },
    clarification: { ...DEFAULT_PIPELINE_CONFIG.clarification, ...config.clarification },
    validation: { ...DEFAULT_PIPELINE_CONFIG.validation, ...config.validation },
  };

  const trace: PipelineTrace = { events: [], totalDurationMs: 0 };
  const startAll = Date.now();

  // Stage 1: Validate input
  const ev1: PipelineEvent = event('input', 'started');
  trace.events.push(ev1);

  let normalizedInput: string;
  try {
    normalizedInput = validateRequirementsInput(input);
    trace.events.push(event('input', 'completed', Date.now() - startAll));
  } catch (e) {
    const err = e instanceof Error ? e : new Error(String(e));
    trace.events.push(event('input', 'failed', Date.now() - startAll, err.message));
    throw new PipelineError('Input validation failed', 'input', err);
  }

  // Stage 2: Deterministic analysis
  trace.events.push(event('analysis', 'started'));
  const analysisStart = Date.now();

  const analysis = analyzeRequirementsDeterministically(normalizedInput, {
    now: timestamp(),
    inferenceConfidence: mergedConfig.analysis?.inferenceConfidence,
  });
  trace.events.push(event('analysis', 'completed', Date.now() - analysisStart));

  // Stage 3: Clarification
  trace.events.push(event('clarification', 'started'));
  const clarifyStart = Date.now();

  const questions = generateClarificationQuestions(analysis, {
    maxQuestions: mergedConfig.clarification?.maxQuestions,
    maxQuestionsPerCategory: mergedConfig.clarification?.maxQuestionsPerCategory,
    minimumPriority: mergedConfig.clarification?.minimumPriority,
    includeOptional: mergedConfig.clarification?.includeOptional,
  });
  trace.events.push(event('clarification', 'completed', Date.now() - clarifyStart));

  // Stage 4: Validation
  trace.events.push(event('validation', 'started'));
  const validationStart = Date.now();

  const report = runValidationPipeline(analysis, {
    enableWarnings: mergedConfig.validation?.enableWarnings,
    enableInfos: mergedConfig.validation?.enableInfos,
    stopOnCritical: mergedConfig.validation?.stopOnCritical,
    maxIssues: mergedConfig.validation?.maxIssues,
  });

  const validationEnd = Date.now();
  trace.events.push(event('validation', report.status === 'FAIL' ? 'failed' : 'completed', validationEnd - validationStart));

  // Finalize trace
  trace.totalDurationMs = Date.now() - startAll;
  trace.events.push(event('complete', 'completed', trace.totalDurationMs));

  return {
    input,
    analysis,
    clarificationQuestions: questions,
    validationReport: report,
    trace,
    valid: report.status === 'PASS',
  };
};
