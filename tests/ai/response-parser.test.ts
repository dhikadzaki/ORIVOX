import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  createResponseParser,
  parseAiResponse,
  type ParserSchema,
} from '../../src/ai/index.js';
import type { AiResponse } from '../../src/ai/provider/index.js';

interface ParsedFixture {
  templateId: string;
  templateVersion: string;
  summary: string;
  score: number;
  items: readonly { readonly name: string; readonly priority: number }[];
}

const schema: ParserSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['templateId', 'templateVersion', 'summary', 'score', 'items'],
  properties: {
    templateId: { const: 'requirements-enrichment' },
    templateVersion: { type: 'string', minLength: 1, maxLength: 20 },
    summary: { type: 'string', minLength: 1, maxLength: 40 },
    score: { type: 'number', minimum: 0, maximum: 1 },
    items: {
      type: 'array',
      maxItems: 2,
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'priority'],
        properties: {
          name: { type: 'string', minLength: 1, maxLength: 20 },
          priority: { type: 'integer', minimum: 1, maximum: 3 },
        },
      },
    },
  },
};

const validObject = (): ParsedFixture => ({
  templateId: 'requirements-enrichment',
  templateVersion: '1.0.0',
  summary: 'Valid summary',
  score: 0.75,
  items: [{ name: 'Risk', priority: 1 }],
});

const response = (content: string): AiResponse => ({
  content,
  provider: ' test-provider ',
  model: ' test-model ',
  usage: { inputTokens: 10, outputTokens: 20, totalTokens: 30 },
  finishReason: ' Stop ',
});

describe('response parser JSON parsing', () => {
  it('parses valid plain JSON into immutable typed data', () => {
    const result = parseAiResponse<ParsedFixture>(response(JSON.stringify(validObject())), { schema });

    assert.equal(result.success, true);
    assert.equal(result.data?.summary, 'Valid summary');
    assert.equal(result.metadata.provider, 'test-provider');
    assert.equal(result.metadata.model, 'test-model');
    assert.equal(result.metadata.finishReason, 'stop');
    assert.equal(result.metadata.inputTokens, 10);
    assert(Object.isFrozen(result));
    assert(Object.isFrozen(result.data));
    assert(Object.isFrozen(result.data?.items));
  });

  it('parses Markdown JSON code blocks and reports recovery', () => {
    const content = ['```json', JSON.stringify(validObject()), '```'].join('\n');
    const result = parseAiResponse<ParsedFixture>(response(content), { schema });

    assert.equal(result.success, true);
    assert(result.report.recoveredIssues.includes('removed-markdown-code-fence'));
  });

  it('parses whitespace-wrapped JSON and reports normalization', () => {
    const result = parseAiResponse<ParsedFixture>(response(`  \n${JSON.stringify(validObject())}\n  `), { schema });

    assert.equal(result.success, true);
    assert(result.report.normalization.includes('trimmed-boundary-whitespace'));
  });

  it('rejects malformed JSON', () => {
    const result = parseAiResponse(response('{"summary": }'), { schema });

    assert.equal(result.success, false);
    assert.equal(result.report.errors[0]?.code, 'INVALID_JSON');
  });

  it('rejects unsupported non-JSON formats', () => {
    const result = parseAiResponse(response('<html></html>'), { schema });

    assert.equal(result.success, false);
    assert.equal(result.report.errors[0]?.code, 'UNSUPPORTED_FORMAT');
  });
});

describe('response parser schema validation', () => {
  it('rejects missing required fields', () => {
    const value = validObject() as Partial<ParsedFixture>;
    delete value.summary;
    const result = parseAiResponse(response(JSON.stringify(value)), { schema });

    assert.equal(result.success, false);
    assert.equal(result.report.errors[0]?.code, 'MISSING_FIELD');
  });

  it('rejects wrong field types', () => {
    const result = parseAiResponse(
      response(JSON.stringify({ ...validObject(), score: 'high' })),
      { schema }
    );

    assert.equal(result.success, false);
    assert.equal(result.report.errors[0]?.code, 'TYPE_MISMATCH');
  });

  it('rejects unknown fields in strict mode', () => {
    const result = parseAiResponse(
      response(JSON.stringify({ ...validObject(), extra: true })),
      { schema }
    );

    assert.equal(result.success, false);
    assert.equal(result.report.errors[0]?.code, 'UNKNOWN_FIELD');
  });

  it('rejects duplicate JSON keys where detectable', () => {
    const result = parseAiResponse(
      response(
        '{"templateId":"requirements-enrichment","templateId":"other","templateVersion":"1.0.0","summary":"Valid summary","score":0.8,"items":[]}'
      ),
      { schema }
    );

    assert.equal(result.success, false);
    assert.equal(result.report.errors[0]?.code, 'DUPLICATE_KEY');
  });

  it('supports allowed root keys when no schema is provided', () => {
    const result = parseAiResponse(response('{"summary":"ok","extra":true}'), {
      allowedKeys: ['summary'],
    });

    assert.equal(result.success, false);
    assert.equal(result.report.errors[0]?.code, 'UNKNOWN_FIELD');
  });
});

describe('response parser normalization and reports', () => {
  it('rejects empty responses before parsing', () => {
    const result = parseAiResponse(response('   '), { schema });

    assert.equal(result.success, false);
    assert.equal(result.report.errors[0]?.code, 'EMPTY_RESPONSE');
  });

  it('rejects responses over the configured byte limit', () => {
    const result = parseAiResponse(response('{"value":"' + 'x'.repeat(100) + '"}'), {
      maxResponseBytes: 20,
    });

    assert.equal(result.success, false);
    assert.equal(result.report.errors[0]?.code, 'TOO_LARGE');
  });

  it('normalizes unicode and line endings without interpreting content', () => {
    const value = { ...validObject(), summary: 'Cafe\u0301' };
    const result = parseAiResponse<ParsedFixture>(
      response(`\uFEFF\r\n${JSON.stringify(value)}\r\n`),
      { schema }
    );

    assert.equal(result.success, true);
    assert.equal(result.data?.summary, 'Café');
    assert(result.report.normalization.includes('removed-bom'));
    assert(result.report.normalization.includes('normalized-line-endings'));
    assert(result.report.normalization.includes('normalized-unicode-nfc'));
  });

  it('omits invalid token usage metadata with a warning', () => {
    const result = parseAiResponse<ParsedFixture>(
      {
        ...response(JSON.stringify(validObject())),
        usage: { inputTokens: -1, outputTokens: 20, totalTokens: 19 },
      },
      { schema }
    );

    assert.equal(result.success, true);
    assert.equal(result.metadata.inputTokens, undefined);
    assert(result.report.warnings.includes('Invalid token usage metadata was omitted.'));
  });

  it('produces deterministic parser reports', () => {
    const input = response(['```', JSON.stringify(validObject()), '```'].join('\n'));
    const first = parseAiResponse<ParsedFixture>(input, { schema });
    const second = parseAiResponse<ParsedFixture>(input, { schema });

    assert.deepEqual(first.report, second.report);
    assert(first.report.inputSizeBytes > 0);
    assert(first.report.outputSizeBytes > 0);
  });

  it('supports reusable parser instances', () => {
    const parser = createResponseParser({ schema });
    const result = parser.parse<ParsedFixture>(response(JSON.stringify(validObject())));

    assert.equal(result.success, true);
    assert.equal(result.data?.templateVersion, '1.0.0');
  });
});
