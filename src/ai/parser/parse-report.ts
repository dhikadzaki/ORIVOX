import { deepFreeze } from '../../core/deep-freeze.js';
import type { ParseReport, ParserIssue } from './parser.types.js';

export const createParseReport = (details: {
  inputSizeBytes: number;
  outputSizeBytes: number;
  normalization?: readonly string[];
  warnings?: readonly string[];
  recoveredIssues?: readonly string[];
  errors?: readonly ParserIssue[];
}): ParseReport =>
  deepFreeze({
    inputSizeBytes: details.inputSizeBytes,
    outputSizeBytes: details.outputSizeBytes,
    normalization: [...(details.normalization ?? [])],
    warnings: [...(details.warnings ?? [])],
    recoveredIssues: [...(details.recoveredIssues ?? [])],
    errors: [...(details.errors ?? [])],
  });

export const firstParserErrorMessage = (
  errors: readonly ParserIssue[]
): string | undefined => errors[0]?.message;
