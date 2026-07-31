import { deepFreeze } from '../../core/deep-freeze.js';
import type { JsonParseResult, ParserIssue } from './parser.types.js';
import { recoverJsonText } from './error-recovery.js';

interface ObjectFrame {
  readonly keys: Set<string>;
  expectingKey: boolean;
}

const duplicateKeyIssue = (key: string): ParserIssue => ({
  code: 'DUPLICATE_KEY',
  message: `Duplicate JSON object key '${key}' was detected.`,
  path: '$',
  value: key,
});

const invalidJsonIssue = (message: string, value: unknown): ParserIssue => ({
  code: 'INVALID_JSON',
  message,
  path: '$.content',
  value,
});

const readJsonString = (text: string, start: number): { value: string; end: number } | null => {
  let value = '';
  for (let index = start + 1; index < text.length; index += 1) {
    const character = text[index];
    if (character === undefined) return null;
    if (character === '\\') {
      const escaped = text[index + 1];
      if (escaped === undefined) return null;
      value += character + escaped;
      index += 1;
      continue;
    }
    if (character === '"') return { value, end: index };
    value += character;
  }
  return null;
};

const nextNonWhitespace = (text: string, start: number): string | undefined => {
  for (let index = start; index < text.length; index += 1) {
    const character = text[index];
    if (character !== undefined && !/\s/u.test(character)) return character;
  }
  return undefined;
};

export const detectDuplicateJsonKeys = (jsonText: string): readonly ParserIssue[] => {
  const issues: ParserIssue[] = [];
  const stack: ObjectFrame[] = [];

  for (let index = 0; index < jsonText.length; index += 1) {
    const character = jsonText[index];
    if (character === undefined) continue;

    if (character === '"') {
      const parsedString = readJsonString(jsonText, index);
      if (parsedString === null) break;
      const frame = stack.at(-1);
      const afterString = nextNonWhitespace(jsonText, parsedString.end + 1);
      if (frame !== undefined && frame.expectingKey && afterString === ':') {
        if (frame.keys.has(parsedString.value)) {
          issues.push(duplicateKeyIssue(parsedString.value));
        } else {
          frame.keys.add(parsedString.value);
        }
        frame.expectingKey = false;
      }
      index = parsedString.end;
      continue;
    }

    if (character === '{') {
      stack.push({ keys: new Set<string>(), expectingKey: true });
      continue;
    }
    if (character === '}') {
      stack.pop();
      continue;
    }
    if (character === ',') {
      const frame = stack.at(-1);
      if (frame !== undefined) frame.expectingKey = true;
    }
  }

  return deepFreeze(issues);
};

export const parseJsonResponseContent = (content: string): JsonParseResult => {
  const recovery = recoverJsonText(content);
  if (recovery.errors.length > 0) {
    return deepFreeze({
      success: false,
      jsonText: recovery.jsonText,
      recoveredIssues: recovery.recoveredIssues,
      errors: recovery.errors,
    });
  }

  const duplicateKeyErrors = detectDuplicateJsonKeys(recovery.jsonText);
  if (duplicateKeyErrors.length > 0) {
    return deepFreeze({
      success: false,
      jsonText: recovery.jsonText,
      recoveredIssues: recovery.recoveredIssues,
      errors: duplicateKeyErrors,
    });
  }

  try {
    const value = JSON.parse(recovery.jsonText) as unknown;
    return deepFreeze({
      success: true,
      value: value as JsonParseResult['value'],
      jsonText: recovery.jsonText,
      recoveredIssues: recovery.recoveredIssues,
      errors: [],
    });
  } catch (error) {
    return deepFreeze({
      success: false,
      jsonText: recovery.jsonText,
      recoveredIssues: recovery.recoveredIssues,
      errors: [
        invalidJsonIssue(
          error instanceof Error ? error.message : 'response content is not valid JSON',
          recovery.jsonText.slice(0, 160)
        ),
      ],
    });
  }
};
