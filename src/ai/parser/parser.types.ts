import type { AiResponse } from '../provider/provider.types.js';

export type ParserJsonValue =
  | string
  | number
  | boolean
  | null
  | readonly ParserJsonValue[]
  | { readonly [key: string]: ParserJsonValue };

export type ParserJsonObject = { readonly [key: string]: ParserJsonValue };

export type ParserSchemaType =
  | 'object'
  | 'array'
  | 'string'
  | 'number'
  | 'integer'
  | 'boolean'
  | 'null';

export interface ParserSchema {
  readonly type?: ParserSchemaType | readonly ParserSchemaType[];
  readonly const?: ParserJsonValue;
  readonly enum?: readonly ParserJsonValue[];
  readonly required?: readonly string[];
  readonly properties?: Readonly<Record<string, ParserSchema>>;
  readonly additionalProperties?: boolean | ParserSchema;
  readonly items?: ParserSchema;
  readonly minLength?: number;
  readonly maxLength?: number;
  readonly minimum?: number;
  readonly maximum?: number;
  readonly minItems?: number;
  readonly maxItems?: number;
}

export type ParserErrorCode =
  | 'INVALID_JSON'
  | 'INVALID_SCHEMA'
  | 'EMPTY_RESPONSE'
  | 'TOO_LARGE'
  | 'UNSUPPORTED_FORMAT'
  | 'UNKNOWN_FIELD'
  | 'MISSING_FIELD'
  | 'TYPE_MISMATCH'
  | 'NORMALIZATION_FAILED'
  | 'DUPLICATE_KEY';

export interface ParserIssue {
  readonly code: ParserErrorCode;
  readonly message: string;
  readonly path: string;
  readonly value?: unknown;
}

export class ParserError extends Error {
  readonly code: ParserErrorCode;
  readonly path: string;
  readonly value?: unknown;

  constructor(details: {
    code: ParserErrorCode;
    message: string;
    path: string;
    value?: unknown;
  }) {
    super(`${details.path}: ${details.message}`);
    this.name = 'ParserError';
    this.code = details.code;
    this.path = details.path;
    this.value = details.value;
  }
}

export interface ParserConfig {
  readonly strictMode: boolean;
  readonly maxResponseBytes: number;
  readonly allowedKeys: readonly string[];
}

export interface ParseAiResponseOptions extends Partial<ParserConfig> {
  readonly schema?: ParserSchema;
}

export interface ParserMetadata {
  readonly provider: string;
  readonly model?: string;
  readonly inputTokens?: number;
  readonly outputTokens?: number;
  readonly totalTokens?: number;
  readonly finishReason?: string;
}

export interface ParseReport {
  readonly inputSizeBytes: number;
  readonly outputSizeBytes: number;
  readonly normalization: readonly string[];
  readonly warnings: readonly string[];
  readonly recoveredIssues: readonly string[];
  readonly errors: readonly ParserIssue[];
}

export interface ParserResult<T = ParserJsonObject> {
  readonly success: boolean;
  readonly data?: T;
  readonly error?: string;
  readonly rawText: string;
  readonly metadata: ParserMetadata;
  readonly report: ParseReport;
}

export interface JsonParseResult {
  readonly success: boolean;
  readonly value?: ParserJsonValue;
  readonly jsonText: string;
  readonly recoveredIssues: readonly string[];
  readonly errors: readonly ParserIssue[];
}

export interface SchemaValidationResult {
  readonly valid: boolean;
  readonly errors: readonly ParserIssue[];
}

export interface NormalizedAiResponse {
  readonly content: string;
  readonly inputSizeBytes: number;
  readonly outputSizeBytes: number;
  readonly metadata: ParserMetadata;
  readonly normalization: readonly string[];
  readonly warnings: readonly string[];
}

export interface ResponseParser {
  parse<T = ParserJsonObject>(
    response: AiResponse,
    options?: ParseAiResponseOptions
  ): ParserResult<T>;
}
