import { deepFreeze } from '../../core/deep-freeze.js';
import {
  AiContextError,
  type AiContext,
  type AiContextInput,
  type AiContextValidationIssue,
  type AiContextValidationReport,
  type AiContextValidationSummary,
} from './context.types.js';
import { isContextSectionPriority } from './context-prioritizer.js';

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const inputError = (message: string, path: string, value: unknown): never => {
  throw new AiContextError({
    code: 'INVALID_CONTEXT_INPUT',
    message,
    path,
    value,
  });
};

const summarizeValidationIssues = (
  issues: readonly AiContextValidationIssue[]
): AiContextValidationSummary => {
  let errors = 0;
  let warnings = 0;
  let infos = 0;

  for (const issue of issues) {
    if (issue.severity === 'ERROR') errors += 1;
    else if (issue.severity === 'WARNING') warnings += 1;
    else infos += 1;
  }

  return {
    total: issues.length,
    errors,
    warnings,
    infos,
  };
};

const normalizedValue = (value: string): string =>
  value.trim().replace(/\s+/gu, ' ').toLocaleLowerCase('en-US');

const duplicateIssues = (
  values: readonly string[],
  code: Extract<
    AiContextValidationIssue['code'],
    'DUPLICATE_ENTITY' | 'DUPLICATE_REQUIREMENT'
  >,
  path: string,
  label: string
): AiContextValidationIssue[] => {
  const seen = new Map<string, string>();
  const issues: AiContextValidationIssue[] = [];

  values.forEach((value, index) => {
    const normalized = normalizedValue(value);
    if (normalized.length === 0) return;

    const firstValue = seen.get(normalized);
    if (firstValue === undefined) {
      seen.set(normalized, value);
      return;
    }

    issues.push({
      code,
      severity: 'WARNING',
      message: `Duplicate ${label} '${value}' matches '${firstValue}'.`,
      path: `${path}[${index}]`,
    });
  });

  return issues;
};

export const validateAiContextInput = (
  analysis: AiContextInput
): void => {
  if (!isObject(analysis)) inputError('analysis must be an object', '$', analysis);
  if (typeof analysis.input !== 'string') {
    inputError('input must be a string', '$.input', analysis.input);
  }
  if (!isObject(analysis.analysis)) {
    inputError('analysis.analysis must be an object', '$.analysis', analysis.analysis);
  }
  if (typeof analysis.analysis.originalInput !== 'string') {
    inputError(
      'analysis.originalInput must be a string',
      '$.analysis.originalInput',
      analysis.analysis.originalInput
    );
  }
  if (analysis.input.trim().length === 0 && analysis.analysis.originalInput.trim().length === 0) {
    inputError('original input must not be empty', '$.input', analysis.input);
  }
  if (!Array.isArray(analysis.clarificationQuestions)) {
    inputError(
      'clarificationQuestions must be an array',
      '$.clarificationQuestions',
      analysis.clarificationQuestions
    );
  }
  if (!isObject(analysis.validationReport)) {
    inputError(
      'validationReport must be an object',
      '$.validationReport',
      analysis.validationReport
    );
  }
  if (!Array.isArray(analysis.validationReport.issues)) {
    inputError(
      'validationReport.issues must be an array',
      '$.validationReport.issues',
      analysis.validationReport.issues
    );
  }
};

export const validateAiContext = (context: AiContext): AiContextValidationReport => {
  const issues: AiContextValidationIssue[] = [];

  if (context.originalInput.trim().length === 0) {
    issues.push({
      code: 'EMPTY_SECTION',
      severity: 'ERROR',
      message: 'Original input must not be empty.',
      path: '$.originalInput',
      sectionName: 'originalInput',
    });
  }

  if (context.deterministic.goal === null || context.deterministic.goal.trim().length === 0) {
    issues.push({
      code: 'MISSING_GOAL',
      severity: 'WARNING',
      message: 'Project goal was not identified by deterministic analysis.',
      path: '$.deterministic.goal',
      sectionName: 'goal',
    });
  }

  if (context.deterministic.actors.length === 0) {
    issues.push({
      code: 'MISSING_ACTORS',
      severity: 'WARNING',
      message: 'No actors were identified by deterministic analysis.',
      path: '$.deterministic.actors',
      sectionName: 'actors',
    });
  }

  issues.push(
    ...duplicateIssues(
      context.deterministic.entities,
      'DUPLICATE_ENTITY',
      '$.deterministic.entities',
      'entity'
    ),
    ...duplicateIssues(
      [
        ...context.deterministic.functionalRequirements,
        ...context.deterministic.nonFunctionalRequirements,
      ],
      'DUPLICATE_REQUIREMENT',
      '$.deterministic.requirements',
      'requirement'
    )
  );

  context.sections.forEach((section, index) => {
    if (!isContextSectionPriority(section.priority)) {
      issues.push({
        code: 'INVALID_PRIORITY',
        severity: 'ERROR',
        message: `Section '${section.title}' has an invalid priority.`,
        path: `$.sections[${index}].priority`,
        sectionName: section.name,
      });
    }
    if (section.content.trim().length === 0) {
      issues.push({
        code: 'EMPTY_SECTION',
        severity: section.required ? 'ERROR' : 'INFO',
        message: `Section '${section.title}' is empty.`,
        path: `$.sections[${index}].content`,
        sectionName: section.name,
      });
    }
  });

  if (context.metadata.schemaVersion !== 1 || context.metadata.contextVersion !== 1) {
    issues.push({
      code: 'INVALID_METADATA',
      severity: 'ERROR',
      message: 'Context metadata version is invalid.',
      path: '$.metadata',
      sectionName: 'metadata',
    });
  }

  const summary = summarizeValidationIssues(issues);
  return deepFreeze({
    valid: summary.errors === 0,
    issues,
    summary,
  });
};
