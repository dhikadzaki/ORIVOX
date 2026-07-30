import { deepFreeze } from '../../core/deep-freeze.js';
import type { AiResponse } from '../provider/provider.types.js';
import { parseJsonResponseContent } from './json-parser.js';
import { byteLength, normalizeAiResponse } from './normalizer.js';
import { createParseReport, firstParserErrorMessage } from './parse-report.js';
import type {
  ParseAiResponseOptions,
  ParserConfig,
  ParserIssue,
  ParserJsonObject,
  ParserMetadata,
  ParserResult,
  ResponseParser,
} from './parser.types.js';
import { validateAiResponseInput } from './response-validator.js';
import { validateAgainstSchema } from './schema-validator.js';

export const DEFAULT_MAX_RESPONSE_BYTES = 1_048_576;

export const DEFAULT_PARSER_CONFIG: ParserConfig = deepFreeze({
  strictMode: true,
  maxResponseBytes: DEFAULT_MAX_RESPONSE_BYTES,
  allowedKeys: [],
});

const unknownMetadata = (response: AiResponse): ParserMetadata => {
  const responseRecord = response as unknown as Record<string, unknown>;
  const provider = responseRecord.provider;
  const model = responseRecord.model;
  return deepFreeze({
    provider: typeof provider === 'string' && provider.trim().length > 0 ? provider.trim() : 'unknown',
    ...(typeof model === 'string' && model.trim().length > 0 ? { model: model.trim() } : {}),
  });
};

const resolveParserConfig = (
  options: ParseAiResponseOptions
): { readonly config: ParserConfig; readonly errors: readonly ParserIssue[] } => {
  const errors: ParserIssue[] = [];
  const maxResponseBytes = options.maxResponseBytes ?? DEFAULT_PARSER_CONFIG.maxResponseBytes;
  const allowedKeys = options.allowedKeys ?? DEFAULT_PARSER_CONFIG.allowedKeys;

  if (!Number.isInteger(maxResponseBytes) || maxResponseBytes <= 0) {
    errors.push({
      code: 'INVALID_SCHEMA',
      message: 'maxResponseBytes must be a positive integer',
      path: '$.maxResponseBytes',
      value: maxResponseBytes,
    });
  }

  if (!Array.isArray(allowedKeys) || !allowedKeys.every((key) => typeof key === 'string')) {
    errors.push({
      code: 'INVALID_SCHEMA',
      message: 'allowedKeys must be an array of strings',
      path: '$.allowedKeys',
      value: allowedKeys,
    });
  }

  return deepFreeze({
    config: {
      strictMode: options.strictMode ?? DEFAULT_PARSER_CONFIG.strictMode,
      maxResponseBytes:
        Number.isInteger(maxResponseBytes) && maxResponseBytes > 0
          ? maxResponseBytes
          : DEFAULT_PARSER_CONFIG.maxResponseBytes,
      allowedKeys: Array.isArray(allowedKeys) ? [...allowedKeys] : [],
    },
    errors,
  });
};

const failure = <T>(details: {
  rawText: string;
  metadata: ParserMetadata;
  inputSizeBytes: number;
  outputSizeBytes: number;
  normalization?: readonly string[];
  warnings?: readonly string[];
  recoveredIssues?: readonly string[];
  errors: readonly ParserIssue[];
}): ParserResult<T> =>
  deepFreeze({
    success: false,
    error: firstParserErrorMessage(details.errors) ?? 'response parsing failed',
    rawText: details.rawText,
    metadata: details.metadata,
    report: createParseReport({
      inputSizeBytes: details.inputSizeBytes,
      outputSizeBytes: details.outputSizeBytes,
      normalization: details.normalization,
      warnings: details.warnings,
      recoveredIssues: details.recoveredIssues,
      errors: details.errors,
    }),
  });

export const parseAiResponse = <T = ParserJsonObject>(
  response: AiResponse,
  options: ParseAiResponseOptions = {}
): ParserResult<T> => {
  const resolved = resolveParserConfig(options);
  if (resolved.errors.length > 0) {
    const content = typeof (response as unknown as Record<string, unknown>).content === 'string'
      ? ((response as unknown as Record<string, unknown>).content as string)
      : '';
    return failure({
      rawText: content,
      metadata: unknownMetadata(response),
      inputSizeBytes: byteLength(content),
      outputSizeBytes: 0,
      errors: resolved.errors,
    });
  }

  const responseValidation = validateAiResponseInput(response, resolved.config);
  if (!responseValidation.valid) {
    const content = typeof (response as unknown as Record<string, unknown>).content === 'string'
      ? ((response as unknown as Record<string, unknown>).content as string)
      : '';
    return failure({
      rawText: content,
      metadata: unknownMetadata(response),
      inputSizeBytes: byteLength(content),
      outputSizeBytes: 0,
      errors: responseValidation.errors,
    });
  }

  let normalized;
  try {
    normalized = normalizeAiResponse(response);
  } catch (error) {
    return failure({
      rawText: response.content,
      metadata: unknownMetadata(response),
      inputSizeBytes: byteLength(response.content),
      outputSizeBytes: 0,
      errors: [
        {
          code: 'NORMALIZATION_FAILED',
          message: error instanceof Error ? error.message : 'failed to normalize AI response',
          path: '$.content',
        },
      ],
    });
  }

  const parsed = parseJsonResponseContent(normalized.content);
  if (!parsed.success || parsed.value === undefined) {
    return failure({
      rawText: normalized.content,
      metadata: normalized.metadata,
      inputSizeBytes: normalized.inputSizeBytes,
      outputSizeBytes: byteLength(parsed.jsonText),
      normalization: normalized.normalization,
      warnings: normalized.warnings,
      recoveredIssues: parsed.recoveredIssues,
      errors: parsed.errors,
    });
  }

  const schemaValidation = validateAgainstSchema(parsed.value, options.schema, resolved.config);
  if (!schemaValidation.valid) {
    return failure({
      rawText: normalized.content,
      metadata: normalized.metadata,
      inputSizeBytes: normalized.inputSizeBytes,
      outputSizeBytes: byteLength(parsed.jsonText),
      normalization: normalized.normalization,
      warnings: normalized.warnings,
      recoveredIssues: parsed.recoveredIssues,
      errors: schemaValidation.errors,
    });
  }

  const result: ParserResult<T> = {
    success: true,
    data: deepFreeze(structuredClone(parsed.value)) as unknown as T,
    rawText: normalized.content,
    metadata: normalized.metadata,
    report: createParseReport({
      inputSizeBytes: normalized.inputSizeBytes,
      outputSizeBytes: byteLength(parsed.jsonText),
      normalization: normalized.normalization,
      warnings: normalized.warnings,
      recoveredIssues: parsed.recoveredIssues,
      errors: [],
    }),
  };
  return deepFreeze(result) as ParserResult<T>;
};

export const createResponseParser = (
  options: ParseAiResponseOptions = {}
): ResponseParser => ({
  parse: (response, overrides = {}) =>
    parseAiResponse(response, {
      ...options,
      ...overrides,
      ...(overrides.schema === undefined ? { schema: options.schema } : {}),
    }),
});
