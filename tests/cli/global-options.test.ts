import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { parseGlobalOptions } from '../../src/cli/global-options.js';
import { error, setLogLevel } from '../../src/cli/logger.js';
import {
  containsSensitiveText,
  redactSensitive,
  redactText,
} from '../../src/infrastructure/security/redaction.js';

describe('global provider option', () => {
  it('parses separated and assigned provider overrides before the command', () => {
    assert.deepEqual(parseGlobalOptions(['--provider', 'OpenAI', 'status']), {
      argv: ['status'],
      providerOverride: 'openai',
    });
    assert.deepEqual(parseGlobalOptions(['--debug', '--provider=ollama', 'provider', 'status']), {
      argv: ['provider', 'status'],
      providerOverride: 'ollama',
    });
  });

  it('does not consume provider-like free-form command arguments', () => {
    assert.deepEqual(parseGlobalOptions(['scope', '--provider', 'openai']), {
      argv: ['scope', '--provider', 'openai'],
    });
  });

  it('rejects missing, invalid, and duplicate overrides', () => {
    assert.match(parseGlobalOptions(['--provider']).error ?? '', /requires/);
    assert.match(parseGlobalOptions(['--provider=bad_name']).error ?? '', /requires/);
    assert.match(
      parseGlobalOptions(['--provider', 'openai', '--provider=ollama', 'status'])
        .error ?? '',
      /only be specified once/
    );
  });
});

describe('secret redaction', () => {
  it('redacts bearer tokens, OpenAI keys, assignments, and known values', () => {
    const redacted = redactText(
      'Bearer abc123 sk-abcdefghijkl apiKey=value custom-secret "accessToken":"json-secret"',
      ['custom-secret']
    );
    assert.equal(redacted.includes('abc123'), false);
    assert.equal(redacted.includes('sk-abcdefghijkl'), false);
    assert.equal(redacted.includes('value'), false);
    assert.equal(redacted.includes('custom-secret'), false);
    assert.equal(redacted.includes('json-secret'), false);
  });

  it('detects and redacts common standalone secret formats', () => {
    const jwt = 'eyJhbGciOiJub25lIn0.eyJzdWIiOiJvcmldm94In0.signature123';
    const github = 'ghp_1234567890abcdef1234567890abcdef1234';
    const privateKey = '-----BEGIN PRIVATE KEY-----\nabc123\n-----END PRIVATE KEY-----';
    const safe = 'Use token-based pagination as a product requirement.';

    assert.equal(containsSensitiveText(jwt), true);
    assert.equal(containsSensitiveText(github), true);
    assert.equal(containsSensitiveText(privateKey), true);
    assert.equal(containsSensitiveText(safe), false);

    const redacted = redactText(`${jwt} ${github} ${privateKey}`);
    assert.equal(redacted.includes(jwt), false);
    assert.equal(redacted.includes(github), false);
    assert.equal(redacted.includes('abc123'), false);
  });

  it('recursively redacts sensitive keys and handles circular values', () => {
    const context: Record<string, unknown> = {
      authorization: 'raw',
      nested: { token: 'raw-token', safe: 'visible' },
      accessToken: 'access-token-value',
      clientSecret: 'client-secret-value',
      list: ['apiKey=hidden'],
    };
    context.circular = context;
    const redacted = redactSensitive(context) as Record<string, unknown>;
    assert.equal(redacted.authorization, '[REDACTED]');
    assert.equal((redacted.nested as Record<string, unknown>).token, '[REDACTED]');
    assert.equal((redacted.nested as Record<string, unknown>).safe, 'visible');
    assert.equal(redacted.accessToken, '[REDACTED]');
    assert.equal(redacted.clientSecret, '[REDACTED]');
    assert.equal(redacted.circular, '[Circular]');
  });

  it('redacts structured logger context even at debug level', () => {
    setLogLevel('ERROR');
    let output = '';
    const originalWrite = process.stderr.write;
    process.stderr.write = (chunk: unknown) => {
      output += String(chunk);
      return true;
    };
    try {
      error('provider failed with token=message-secret', {
        apiKey: 'visible-secret',
        safe: 'ok',
      });
    } finally {
      process.stderr.write = originalWrite;
    }
    assert.equal(output.includes('visible-secret'), false);
    assert.equal(output.includes('message-secret'), false);
    assert(output.includes('[REDACTED]'));
    assert(output.includes('ok'));

    const json = redactText('{"accessToken":"json-secret"}');
    assert.equal(json.includes('json-secret'), false);
  });
});
