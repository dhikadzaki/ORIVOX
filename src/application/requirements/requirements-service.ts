import type { Memory } from '../../core/brain/index.js';
import {
  analyzeRequirementsDeterministically,
  createStableRequirementId,
  mergeValidatedAiSuggestions,
  validateRequirementsAnalysis,
  type AnalysisItem,
  type ClarificationQuestion,
  type RequirementsAnalysis,
} from '../../core/requirements/index.js';
import type { ReasoningProvider } from '../../core/reasoning/engine.js';
import type { RequirementsAnalysisRepository } from '../ports/requirements-analysis-repository.js';
import type { WorkspaceRepository } from '../ports/workspace-repository.js';
import type { AiEngine } from '../../ai/orchestrator/index.js';
import { reasonWithFallback } from '../reasoning/reasonWithFallback.js';
import {
  buildRequirementsAiRequest,
  createRequirementsAiProvider,
} from './requirements-ai.js';
import { runAiEngineForRequirements } from './requirements-ai-engine.js';

export type RequirementsApplicationErrorCode =
  | 'WORKSPACE_NOT_INITIALIZED'
  | 'NOT_FOUND'
  | 'INVALID_INPUT'
  | 'PERSISTENCE';

const APPLICATION_ERROR_MESSAGES: Record<
  RequirementsApplicationErrorCode,
  string
> = {
  WORKSPACE_NOT_INITIALIZED:
    'An initialized workspace is required for requirements analysis.',
  NOT_FOUND: 'No requirements analysis was found.',
  INVALID_INPUT: 'The requirements request is invalid.',
  PERSISTENCE: 'Requirements data could not be read or saved.',
};

export class RequirementsApplicationError extends Error {
  readonly code: RequirementsApplicationErrorCode;

  constructor(code: RequirementsApplicationErrorCode, options?: ErrorOptions) {
    super(APPLICATION_ERROR_MESSAGES[code], options);
    this.name = 'RequirementsApplicationError';
    this.code = code;
  }
}

export interface RequirementsServiceDependencies {
  workspaceRepository: WorkspaceRepository;
  analysisRepository: RequirementsAnalysisRepository;
  provider: ReasoningProvider;
  memory?: Memory;
  aiEngine?: AiEngine;
}

export interface AnalyzeRequirementsOptions {
  input: string;
  deterministic?: boolean;
  save?: boolean;
  now?: string;
  signal?: AbortSignal;
}

export interface RequirementsAnalysisResult {
  analysis: RequirementsAnalysis;
  saved: boolean;
  warnings: readonly string[];
}

export type RequirementsExportFormat = 'json' | 'markdown';

export interface RequirementsService {
  analyzeRequirements(
    options: AnalyzeRequirementsOptions
  ): Promise<RequirementsAnalysisResult>;
  showRequirements(): Promise<RequirementsAnalysis>;
  getRequirementsQuestions(): Promise<ClarificationQuestion[]>;
  exportRequirements(format: RequirementsExportFormat): Promise<string>;
  clearRequirements(): Promise<boolean>;
}

export const ensureRequirementsWorkspace = async (
  workspaceRepository: WorkspaceRepository
): Promise<void> => {
  let workspace;
  try {
    workspace = await workspaceRepository.load();
  } catch (error) {
    throw new RequirementsApplicationError('PERSISTENCE', { cause: error });
  }
  if (workspace === null || !workspace.initialized) {
    throw new RequirementsApplicationError('WORKSPACE_NOT_INITIALIZED');
  }
};

const confirmed = (item: AnalysisItem | null): boolean =>
  item !== null &&
  item.provenance.confirmation === 'CONFIRMED' &&
  item.provenance.kind !== 'AI_SUGGESTION';

const confirmedCount = (items: readonly AnalysisItem[]): number =>
  items.filter(confirmed).length;

const storeProjectMemory = (
  memory: Memory,
  analysis: RequirementsAnalysis
): void => {
  const goal = confirmed(analysis.projectGoal)
    ? analysis.projectGoal?.value ?? null
    : null;
  const content = JSON.stringify({
    goal,
    status: analysis.status,
    counts: {
      stakeholders: confirmedCount(analysis.stakeholders),
      actors: confirmedCount(analysis.actors),
      functionalRequirements: confirmedCount(analysis.functionalRequirements),
      nonFunctionalRequirements: confirmedCount(
        analysis.nonFunctionalRequirements
      ),
      businessRules: confirmedCount(analysis.businessRules),
      constraints: confirmedCount(analysis.constraints),
      assumptions: confirmedCount(analysis.assumptions),
      entities: confirmedCount(analysis.entities),
      boundedContexts: confirmedCount(analysis.boundedContexts),
      domainEvents: confirmedCount(analysis.domainEvents),
      risks: confirmedCount(analysis.risks),
      ambiguities: confirmedCount(analysis.ambiguities),
    },
  });
  memory.store({
    id: createStableRequirementId('requirements-memory', analysis.id),
    category: 'project',
    content,
    tags: ['requirements', analysis.status.toLocaleLowerCase('en-US')],
    createdAt: analysis.updatedAt,
  });
};

export const persistRequirementsAnalysis = async (
  dependencies: Pick<
    RequirementsServiceDependencies,
    'analysisRepository' | 'memory'
  >,
  analysis: RequirementsAnalysis
): Promise<readonly string[]> => {
  let canonical: RequirementsAnalysis;
  try {
    canonical = validateRequirementsAnalysis(analysis);
    await dependencies.analysisRepository.save(canonical);
  } catch (error) {
    throw new RequirementsApplicationError('PERSISTENCE', { cause: error });
  }
  if (dependencies.memory === undefined) return Object.freeze([]);
  try {
    storeProjectMemory(dependencies.memory, canonical);
    return Object.freeze([]);
  } catch {
    return Object.freeze([
      'Requirements were saved, but the project memory summary could not be stored.',
    ]);
  }
};

const deterministicAnalysis = (
  options: AnalyzeRequirementsOptions,
  mode: 'DETERMINISTIC' | 'DETERMINISTIC_FALLBACK' = 'DETERMINISTIC'
): RequirementsAnalysis => {
  try {
    return analyzeRequirementsDeterministically(options.input, {
      ...(options.now === undefined ? {} : { now: options.now }),
      mode,
    });
  } catch (error) {
    throw new RequirementsApplicationError('INVALID_INPUT', { cause: error });
  }
};

export const analyzeRequirements = async (
  dependencies: RequirementsServiceDependencies,
  options: AnalyzeRequirementsOptions
): Promise<RequirementsAnalysisResult> => {
  await ensureRequirementsWorkspace(dependencies.workspaceRepository);
  const deterministic = deterministicAnalysis(options);
  if (deterministic.status === 'OUT_OF_SCOPE') {
    return { analysis: deterministic, saved: false, warnings: Object.freeze([]) };
  }

  let analysis = deterministic;
  let warnings: readonly string[] = Object.freeze([]);
  if (options.deterministic !== true) {
    if (dependencies.aiEngine) {
      const aiResult = await runAiEngineForRequirements(deterministic, {
        signal: options.signal,
      });
      warnings = aiResult.warnings;
      if (Object.keys(aiResult.suggestions).length > 0) {
        analysis = mergeValidatedAiSuggestions(deterministic, aiResult.suggestions, {
          ...(options.now === undefined ? {} : { now: options.now }),
        });
      }
    } else if (dependencies.provider.name !== 'noop') {
      let enriched: RequirementsAnalysis | undefined;
      let fallback: RequirementsAnalysis | undefined;
      const validatingProvider = createRequirementsAiProvider(
        dependencies.provider,
        (suggestions) => {
          enriched = mergeValidatedAiSuggestions(deterministic, suggestions, {
            ...(options.now === undefined ? {} : { now: options.now }),
          });
        }
      );
      const outcome = await reasonWithFallback({
        provider: validatingProvider,
        request: buildRequirementsAiRequest(
          deterministic.originalInput,
          deterministic,
          options.signal
        ),
        deterministic: () => {
          fallback = deterministicAnalysis(options, 'DETERMINISTIC_FALLBACK');
          return fallback.id;
        },
      });
      warnings = outcome.warnings;
      analysis =
        outcome.response.source === 'ai'
          ? (enriched ?? deterministic)
          : (fallback ?? deterministicAnalysis(options, 'DETERMINISTIC_FALLBACK'));
    }
  }

  if (options.save === false) {
    return { analysis, saved: false, warnings };
  }
  const persistenceWarnings = await persistRequirementsAnalysis(
    dependencies,
    analysis
  );
  return {
    analysis,
    saved: true,
    warnings: Object.freeze([...warnings, ...persistenceWarnings]),
  };
};

export const showRequirements = async (
  dependencies: RequirementsServiceDependencies
): Promise<RequirementsAnalysis> => {
  await ensureRequirementsWorkspace(dependencies.workspaceRepository);
  let loaded: RequirementsAnalysis | null;
  try {
    loaded = await dependencies.analysisRepository.load();
    if (loaded === null) {
      throw new RequirementsApplicationError('NOT_FOUND');
    }
    return validateRequirementsAnalysis(loaded);
  } catch (error) {
    if (error instanceof RequirementsApplicationError) throw error;
    throw new RequirementsApplicationError('PERSISTENCE', { cause: error });
  }
};

export const getRequirementsQuestions = async (
  dependencies: RequirementsServiceDependencies
): Promise<ClarificationQuestion[]> => {
  const analysis = await showRequirements(dependencies);
  return structuredClone(analysis.clarificationQuestions);
};

const escapeMarkdown = (value: string): string =>
  value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/gu, '')
    .replace(/&/gu, '&amp;')
    .replace(/</gu, '&lt;')
    .replace(/>/gu, '&gt;');

const markdownList = (heading: string, values: readonly AnalysisItem[]): string[] =>
  values.length === 0
    ? [`## ${heading}`, '', '_None._']
    : [
        `## ${heading}`,
        '',
        ...values.map((item) => `- ${escapeMarkdown(item.value)}`),
      ];

const renderRequirementsMarkdown = (analysis: RequirementsAnalysis): string => {
  const lines = [
    '# Requirements Analysis',
    '',
    `Status: ${analysis.status}`,
    `Mode: ${analysis.mode}`,
    '',
    '## Project Goal',
    '',
    analysis.projectGoal?.value ?? '_Not established._',
    '',
    '## Problem Statement',
    '',
    analysis.problemStatement?.value ?? '_Not established._',
    '',
    ...markdownList('Stakeholders', analysis.stakeholders),
    '',
    ...markdownList('Actors', analysis.actors),
    '',
    ...markdownList(
      'Functional Requirements',
      analysis.functionalRequirements
    ),
    '',
    ...markdownList(
      'Non-Functional Requirements',
      analysis.nonFunctionalRequirements
    ),
    '',
    ...markdownList('Business Rules', analysis.businessRules),
    '',
    ...markdownList('Constraints', analysis.constraints),
    '',
    ...markdownList('Assumptions', analysis.assumptions),
    '',
    ...markdownList('Entities', analysis.entities),
    '',
    ...markdownList('Bounded Contexts', analysis.boundedContexts),
    '',
    ...markdownList('Domain Events', analysis.domainEvents),
    '',
    ...markdownList('Risks', analysis.risks),
    '',
    ...markdownList('Ambiguities', analysis.ambiguities),
    '',
    ...markdownList(
      'Clarification Questions',
      analysis.clarificationQuestions
    ),
  ];
  return `${lines.join('\n')}\n`;
};

export const exportRequirements = async (
  dependencies: RequirementsServiceDependencies,
  format: RequirementsExportFormat
): Promise<string> => {
  if (format !== 'json' && format !== 'markdown') {
    throw new RequirementsApplicationError('INVALID_INPUT');
  }
  const analysis = await showRequirements(dependencies);
  return format === 'json'
    ? `${JSON.stringify(analysis, null, 2)}\n`
    : renderRequirementsMarkdown(analysis);
};

export const clearRequirements = async (
  dependencies: RequirementsServiceDependencies
): Promise<boolean> => {
  await ensureRequirementsWorkspace(dependencies.workspaceRepository);
  try {
    return await dependencies.analysisRepository.clear();
  } catch (error) {
    throw new RequirementsApplicationError('PERSISTENCE', { cause: error });
  }
};

export const createRequirementsService = (
  dependencies: RequirementsServiceDependencies
): RequirementsService => ({
  analyzeRequirements: (options) => analyzeRequirements(dependencies, options),
  showRequirements: () => showRequirements(dependencies),
  getRequirementsQuestions: () => getRequirementsQuestions(dependencies),
  exportRequirements: (format) => exportRequirements(dependencies, format),
  clearRequirements: () => clearRequirements(dependencies),
});
