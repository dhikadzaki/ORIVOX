import { test } from 'node:test';
import assert from 'node:assert';
import {
  formatUserError,
  userErrors,
} from '../../src/cli/user-error.js';

test('formatUserError returns structured message', () => {
  const result = formatUserError({
    problem: 'Test problem.',
    cause: 'Test cause.',
    solution: 'Test solution.',
  });

  assert(result.includes('Test problem.'));
  assert(result.includes('Cause: Test cause.'));
  assert(result.includes('Solution: Test solution.'));
});

test('formatUserError includes reference when provided', () => {
  const result = formatUserError({
    problem: 'Problem.',
    cause: 'Cause.',
    solution: 'Solution.',
    reference: 'docs/test.md',
  });

  assert(result.includes('Reference: docs/test.md'));
});

test('userErrors contains expected error factories', () => {
  assert.strictEqual(typeof userErrors.workspaceNotInitialized, 'function');
  assert.strictEqual(typeof userErrors.invalidCommand, 'function');
  assert.strictEqual(typeof userErrors.invalidArgument, 'function');
  assert.strictEqual(typeof userErrors.missingArgument, 'function');
  assert.strictEqual(typeof userErrors.brainNotConfigured, 'function');
  assert.strictEqual(typeof userErrors.providerNotAvailable, 'function');
  assert.strictEqual(typeof userErrors.architectureInvalid, 'function');
});

test('workspaceNotInitialized error format', () => {
  const error = userErrors.workspaceNotInitialized('/test/dir');
  assert(error.problem.includes('not initialized'));
  assert(error.cause.includes('/test/dir/.orivox'));
  assert(error.solution.includes('doctor --repair'));
});

test('invalidCommand error format', () => {
  const error = userErrors.invalidCommand('typo');
  assert(error.problem.includes('typo'));
  assert(error.solution.includes('orivox help'));
});

test('providerNotAvailable error format', () => {
  const error = userErrors.providerNotAvailable('noop');
  assert(error.problem.includes('noop'));
  assert(error.solution.includes('Deterministic features remain available'));
});
