import { deepFreeze } from '../../core/deep-freeze.js';
import type { ParserIssue } from './parser.types.js';

export interface JsonRecoveryResult {
  readonly jsonText: string;
  readonly recoveredIssues: readonly string[];
  readonly errors: readonly ParserIssue[];
}

const FENCED_JSON_PATTERN = /^```(?:json|JSON)?[ \t]*\n?([\s\S]*?)\n?```$/u;

const unsupportedFormat = (message: string, value: unknown): ParserIssue => ({
  code: 'UNSUPPORTED_FORMAT',
  message,
  path: '$.content',
  value,
});

export const recoverJsonText = (content: string): JsonRecoveryResult => {
  const recoveredIssues: string[] = [];
  const errors: ParserIssue[] = [];
  let jsonText = content.trim();

  const fenced = FENCED_JSON_PATTERN.exec(jsonText);
  if (fenced !== null) {
    jsonText = (fenced[1] ?? '').trim();
    recoveredIssues.push('removed-markdown-code-fence');
  }

  if (jsonText.length === 0) {
    errors.push({
      code: 'EMPTY_RESPONSE',
      message: 'response content is empty after normalization',
      path: '$.content',
      value: content,
    });
  } else if (jsonText.startsWith('<')) {
    errors.push(unsupportedFormat('HTML/XML responses are not supported', jsonText.slice(0, 80)));
  } else if (!jsonText.startsWith('{') && !jsonText.startsWith('[')) {
    errors.push(
      unsupportedFormat('response must be a JSON object or array, optionally wrapped in a code fence', jsonText.slice(0, 80))
    );
  }

  return deepFreeze({
    jsonText,
    recoveredIssues,
    errors,
  });
};
