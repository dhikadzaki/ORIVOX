import { deepFreeze } from '../../core/deep-freeze.js';
import type { AiResponse } from '../provider/provider.types.js';
import { byteLength } from './normalizer.js';
import type { ParserConfig, ParserIssue } from './parser.types.js';

const issue = (
  code: ParserIssue['code'],
  message: string,
  path: string,
  value?: unknown
): ParserIssue => ({
  code,
  message,
  path,
  ...(value === undefined ? {} : { value }),
});

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

export const validateAiResponseInput = (
  response: AiResponse,
  config: ParserConfig
): { readonly valid: boolean; readonly errors: readonly ParserIssue[] } => {
  const errors: ParserIssue[] = [];

  if (!isObject(response)) {
    errors.push(issue('INVALID_SCHEMA', 'response must be an object', '$', response));
    return deepFreeze({ valid: false, errors });
  }

  if (typeof response.content !== 'string') {
    errors.push(issue('TYPE_MISMATCH', 'response content must be a string', '$.content', response.content));
    return deepFreeze({ valid: false, errors });
  }

  if (response.content.trim().length === 0) {
    errors.push(issue('EMPTY_RESPONSE', 'response content must not be empty', '$.content', response.content));
  }

  const size = byteLength(response.content);
  if (size > config.maxResponseBytes) {
    errors.push(
      issue(
        'TOO_LARGE',
        `response content is ${size} bytes, exceeding limit ${config.maxResponseBytes}`,
        '$.content',
        size
      )
    );
  }

  if (typeof response.provider !== 'string' || response.provider.trim().length === 0) {
    errors.push(issue('INVALID_SCHEMA', 'response provider must be a non-empty string', '$.provider', response.provider));
  }

  return deepFreeze({
    valid: errors.length === 0,
    errors,
  });
};
