import { deepFreeze } from '../../core/deep-freeze.js';
import type { AiResponse, AiUsage } from '../provider/provider.types.js';
import type { NormalizedAiResponse, ParserMetadata } from './parser.types.js';

const encoder = new TextEncoder();

export const byteLength = (value: string): number => encoder.encode(value).byteLength;

const isNonNegativeInteger = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0;

const normalizeOptionalString = (value: string | undefined): string | undefined => {
  if (value === undefined) return undefined;
  const normalized = value.normalize('NFC').trim();
  return normalized.length === 0 ? undefined : normalized;
};

const normalizedUsage = (
  usage: AiUsage | undefined,
  warnings: string[]
): Pick<ParserMetadata, 'inputTokens' | 'outputTokens' | 'totalTokens'> => {
  if (usage === undefined) return {};
  if (
    !isNonNegativeInteger(usage.inputTokens) ||
    !isNonNegativeInteger(usage.outputTokens) ||
    !isNonNegativeInteger(usage.totalTokens)
  ) {
    warnings.push('Invalid token usage metadata was omitted.');
    return {};
  }

  return {
    inputTokens: usage.inputTokens,
    outputTokens: usage.outputTokens,
    totalTokens: usage.totalTokens,
  };
};

export const normalizeAiResponse = (response: AiResponse): NormalizedAiResponse => {
  const normalization: string[] = [];
  const warnings: string[] = [];
  const inputContent = response.content;
  let content = inputContent;

  if (content.startsWith('\uFEFF')) {
    content = content.slice(1);
    normalization.push('removed-bom');
  }

  const lineEndingNormalized = content.replace(/\r\n?/gu, '\n');
  if (lineEndingNormalized !== content) {
    content = lineEndingNormalized;
    normalization.push('normalized-line-endings');
  }

  const unicodeNormalized = content.normalize('NFC');
  if (unicodeNormalized !== content) {
    content = unicodeNormalized;
    normalization.push('normalized-unicode-nfc');
  }

  const trimmed = content.trim();
  if (trimmed !== content) {
    content = trimmed;
    normalization.push('trimmed-boundary-whitespace');
  }

  const provider = normalizeOptionalString(response.provider) ?? 'unknown';
  const model = normalizeOptionalString(response.model);
  const finishReason = normalizeOptionalString(response.finishReason)?.toLocaleLowerCase('en-US');
  const metadata: ParserMetadata = {
    provider,
    ...(model === undefined ? {} : { model }),
    ...normalizedUsage(response.usage, warnings),
    ...(finishReason === undefined ? {} : { finishReason }),
  };

  return deepFreeze({
    content,
    inputSizeBytes: byteLength(inputContent),
    outputSizeBytes: byteLength(content),
    metadata,
    normalization,
    warnings,
  });
};
