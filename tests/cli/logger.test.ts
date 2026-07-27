import { test } from 'node:test';
import assert from 'node:assert';
import {
  setLogLevel,
  parseLogFlags,
  trace,
  debug,
  info,
  warn,
  error,
} from '../../src/cli/logger.js';

test('logger respects log levels', () => {
  setLogLevel('ERROR');
  let output = '';
  const originalWrite = process.stderr.write;
  process.stderr.write = (chunk: unknown) => {
    output += String(chunk);
    return true;
  };

  try {
    info('should not appear');
    assert.strictEqual(output, '');
    error('important error');
    assert(output.includes('important error'));
  } finally {
    process.stderr.write = originalWrite;
  }
});

test('parseLogFlags handles --verbose', () => {
  setLogLevel('INFO');
  const remaining = parseLogFlags(['--verbose', 'status']);
  assert.deepStrictEqual(remaining, ['status']);
});

test('parseLogFlags handles --debug', () => {
  setLogLevel('INFO');
  const remaining = parseLogFlags(['--debug', 'doctor', '--repair']);
  assert.deepStrictEqual(remaining, ['doctor', '--repair']);
});

test('parseLogFlags passes through regular arguments', () => {
  setLogLevel('INFO');
  const remaining = parseLogFlags(['help', '--verbose']);
  assert.deepStrictEqual(remaining, ['help']);
});

test('logger exports all level functions', () => {
  assert.strictEqual(typeof trace, 'function');
  assert.strictEqual(typeof debug, 'function');
  assert.strictEqual(typeof info, 'function');
  assert.strictEqual(typeof warn, 'function');
  assert.strictEqual(typeof error, 'function');
  assert.strictEqual(typeof setLogLevel, 'function');
  assert.strictEqual(typeof parseLogFlags, 'function');
});
