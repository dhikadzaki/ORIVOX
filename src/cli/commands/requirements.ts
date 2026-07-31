import {
  RequirementsApplicationError,
  createRequirementsService,
  createRequirementsSessionService,
  type RequirementsSessionDependencies,
  type RequirementsServiceDependencies,
} from '../../application/requirements/index.js';
import { CommandContext } from '../../application/commandContext.js';
import type { RequirementsAnalysis } from '../../core/requirements/index.js';
import { print, printError } from '../output.js';
import {
  renderQuestionsTerminal,
  renderRequirementsJson,
  renderRequirementsMarkdown,
  renderRequirementsTerminal,
  sanitizeRequirementsOutput,
} from '../requirements-report.js';
import { startRequirementsRepl } from '../requirements-repl.js';

export type RequirementsOutputFormat = 'terminal' | 'json' | 'markdown';

interface AnalyzeArguments {
  input: string;
  deterministic: boolean;
  save: boolean;
  format: RequirementsOutputFormat;
}

interface FormatArguments {
  format: RequirementsOutputFormat;
}

const usage = (): void => {
  print('Usage:');
  print('  orivox requirements analyze [--deterministic] [--no-save] [--format <terminal|json|markdown>] "<description>"');
  print('  orivox requirements show [--format <terminal|json|markdown>]');
  print('  orivox requirements questions [--format <terminal|json|markdown>]');
  print('  orivox requirements export --format <json|markdown>');
  print('  orivox requirements clear');
  print('  orivox requirements session [--deterministic]');
};

const parseFormat = (value: string | undefined): RequirementsOutputFormat | null =>
  value === 'terminal' || value === 'json' || value === 'markdown'
    ? value
    : null;

export const parseRequirementsAnalyzeArguments = (
  args: readonly string[]
): AnalyzeArguments | string => {
  let deterministic = false;
  let save = true;
  let format: RequirementsOutputFormat = 'terminal';
  let formatSpecified = false;
  let optionsEnded = false;
  const input: string[] = [];

  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index];
    if (!optionsEnded && argument === '--') {
      optionsEnded = true;
      continue;
    }
    if (!optionsEnded && argument === '--deterministic') {
      if (deterministic) return '--deterministic may only be specified once.';
      deterministic = true;
      continue;
    }
    if (!optionsEnded && argument === '--no-save') {
      if (!save) return '--no-save may only be specified once.';
      save = false;
      continue;
    }
    if (!optionsEnded && (argument === '--format' || argument?.startsWith('--format='))) {
      if (formatSpecified) return '--format may only be specified once.';
      const inline = argument.startsWith('--format=')
        ? argument.slice('--format='.length)
        : undefined;
      const candidate = inline ?? args[index + 1];
      if (inline === undefined) index += 1;
      const parsed = parseFormat(candidate);
      if (parsed === null) return '--format requires terminal, json, or markdown.';
      format = parsed;
      formatSpecified = true;
      continue;
    }
    if (!optionsEnded && argument?.startsWith('--')) {
      return `Unknown requirements option '${argument}'.`;
    }
    if (argument !== undefined) input.push(argument);
  }
  const description = input.join(' ').trim();
  if (!description) return 'A project description is required.';
  return { input: description, deterministic, save, format };
};

const parseFormatArguments = (
  args: readonly string[],
  defaultFormat: RequirementsOutputFormat,
  allowTerminal: boolean
): FormatArguments | string => {
  if (args.length === 0) return { format: defaultFormat };
  let value: string | undefined;
  if (args[0] === '--format' && args.length === 2) value = args[1];
  else if (args.length === 1 && args[0]?.startsWith('--format=')) {
    value = args[0].slice('--format='.length);
  } else return 'Only --format is accepted for this command.';
  const format = parseFormat(value);
  if (format === null || (!allowTerminal && format === 'terminal')) {
    return allowTerminal
      ? '--format requires terminal, json, or markdown.'
      : '--format requires json or markdown.';
  }
  return { format };
};

const renderAnalysis = (
  analysis: RequirementsAnalysis,
  format: RequirementsOutputFormat,
  warnings: readonly string[] = []
): string => {
  switch (format) {
    case 'json':
      return renderRequirementsJson(analysis);
    case 'markdown':
      return renderRequirementsMarkdown(analysis);
    case 'terminal':
      return renderRequirementsTerminal(analysis, warnings);
  }
};

const createDependencies = (
  context: CommandContext
): RequirementsSessionDependencies | null => {
  if (
    context.requirementsAnalysisRepository === undefined ||
    context.requirementsSessionRepository === undefined
  ) {
    return null;
  }
  let memory;
  try {
    memory = context.getBrain?.().memory;
  } catch {
    memory = undefined;
  }
  return {
    workspaceRepository: context.workspaceRepository,
    analysisRepository: context.requirementsAnalysisRepository,
    sessionRepository: context.requirementsSessionRepository,
    provider: context.provider,
    ...(memory === undefined ? {} : { memory }),
  };
};

const printApplicationError = (error: unknown): number => {
  if (error instanceof RequirementsApplicationError) {
    printError(error.message);
    return error.code === 'INVALID_INPUT' ? 2 : 1;
  }
  printError('Requirements analysis failed unexpectedly.');
  return 1;
};

export const executeRequirements = async (
  args: string[],
  context: CommandContext
): Promise<number> => {
  const dependencies = createDependencies(context);
  if (dependencies === null) {
    printError('Requirements runtime is not configured.');
    return 1;
  }
  const [subcommand, ...subArgs] = args;
  if (subcommand === '--help' || subcommand === '-h') {
    usage();
    return 0;
  }
  const serviceDependencies: RequirementsServiceDependencies = dependencies;
  const service = createRequirementsService(serviceDependencies);

  try {
    switch (subcommand) {
      case 'analyze': {
        const parsed = parseRequirementsAnalyzeArguments(subArgs);
        if (typeof parsed === 'string') {
          printError(parsed);
          usage();
          return 2;
        }
        const result = await service.analyzeRequirements({
          input: parsed.input,
          deterministic: parsed.deterministic,
          save: parsed.save,
        });
        print(renderAnalysis(result.analysis, parsed.format, result.warnings).trimEnd());
        return 0;
      }
      case 'show': {
        const parsed = parseFormatArguments(subArgs, 'terminal', true);
        if (typeof parsed === 'string') {
          printError(parsed);
          return 2;
        }
        const analysis = await service.showRequirements();
        print(renderAnalysis(analysis, parsed.format).trimEnd());
        return 0;
      }
      case 'questions': {
        const parsed = parseFormatArguments(subArgs, 'terminal', true);
        if (typeof parsed === 'string') {
          printError(parsed);
          return 2;
        }
        const analysis = await service.showRequirements();
        if (parsed.format === 'json') {
          print(JSON.stringify(analysis.clarificationQuestions, null, 2));
        } else if (parsed.format === 'markdown') {
          const lines = analysis.clarificationQuestions.map(
            (question) => {
              const value = sanitizeRequirementsOutput(question.value)
                .replace(/&/gu, '&amp;')
                .replace(/</gu, '&lt;')
                .replace(/>/gu, '&gt;');
              return `- [${question.required ? 'required' : 'optional'}] ${value}`;
            }
          );
          print(`# Clarification Questions\n\n${lines.length > 0 ? lines.join('\n') : '_None._'}`);
        } else {
          print(renderQuestionsTerminal(analysis.clarificationQuestions).trimEnd());
        }
        return 0;
      }
      case 'export': {
        const parsed = parseFormatArguments(subArgs, 'json', false);
        if (typeof parsed === 'string') {
          printError(parsed);
          return 2;
        }
        const analysis = await service.showRequirements();
        print(renderAnalysis(analysis, parsed.format).trimEnd());
        return 0;
      }
      case 'clear':
        if (subArgs.length > 0) {
          printError('Usage: orivox requirements clear');
          return 2;
        }
        print(
          (await service.clearRequirements())
            ? 'Requirements analysis cleared.'
            : 'No requirements analysis was stored.'
        );
        return 0;
      case 'session': {
        if (
          subArgs.length > 1 ||
          (subArgs.length === 1 && subArgs[0] !== '--deterministic')
        ) {
          printError('Usage: orivox requirements session [--deterministic]');
          return 2;
        }
        return startRequirementsRepl(
          createRequirementsSessionService(dependencies),
          {
            mode: subArgs[0] === '--deterministic' ? 'DETERMINISTIC' : 'AI_ALLOWED',
          }
        );
      }
      default:
        usage();
        return subcommand === undefined ? 2 : 2;
    }
  } catch (error) {
    return printApplicationError(error);
  }
};
