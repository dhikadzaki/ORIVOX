import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ENGINEERING_ERROR_CODES,
  isEngineeringErrorCode,
  createEngineeringError,
  createEngineeringWarning,
  createEngineeringResult,
  createEngineeringErrorResult,
} from '../../../src/core/engineering/errors.js';

test('engineering errors - defines all error codes', () => {
  assert.ok(ENGINEERING_ERROR_CODES.includes('ENGINEERING_PROJECT_NOT_FOUND'));
  assert.ok(ENGINEERING_ERROR_CODES.includes('BUILD_FAILED'));
  assert.ok(ENGINEERING_ERROR_CODES.includes('RELEASE_GATE_FAILED'));
  assert.ok(ENGINEERING_ERROR_CODES.includes('ROLLBACK_FAILED'));
});

test('engineering errors - isEngineeringErrorCode', () => {
  assert.ok(isEngineeringErrorCode('ENGINEERING_PROJECT_NOT_FOUND'));
  assert.ok(!isEngineeringErrorCode('UNKNOWN_ERROR'));
  assert.ok(!isEngineeringErrorCode(null));
});

test('engineering errors - createEngineeringError', () => {
  const err = createEngineeringError('ENGINEERING_PROJECT_NOT_FOUND', 'Project not found', 'details-here', 'source-here', 'task-1');
  assert.strictEqual(err.code, 'ENGINEERING_PROJECT_NOT_FOUND');
  assert.strictEqual(err.message, 'Project not found');
  assert.strictEqual(err.details, 'details-here');
  assert.strictEqual(err.source, 'source-here');
  assert.strictEqual(err.taskId, 'task-1');
  assert.ok(Object.isFrozen(err));
});

test('engineering errors - createEngineeringWarning', () => {
  const warn = createEngineeringWarning('RISK_DETECTED', 'High risk change', 'reviewer');
  assert.strictEqual(warn.code, 'RISK_DETECTED');
  assert.strictEqual(warn.message, 'High risk change');
  assert.strictEqual(warn.source, 'reviewer');
  assert.ok(Object.isFrozen(warn));
});

test('engineering errors - createEngineeringResult success', () => {
  const result = createEngineeringResult('test-value', []);
  assert.ok(result.ok);
  assert.strictEqual(result.value, 'test-value');
  assert.deepStrictEqual(result.warnings, []);
  assert.ok(Object.isFrozen(result));
});

test('engineering errors - createEngineeringResult with warnings', () => {
  const warn = createEngineeringWarning('WARN', 'warning message');
  const result = createEngineeringResult('value', [warn]);
  assert.ok(result.ok);
  assert.strictEqual(result.warnings.length, 1);
});

test('engineering errors - createEngineeringErrorResult', () => {
  const err = createEngineeringError('BUILD_FAILED', 'Build failed');
  const result = createEngineeringErrorResult(err);
  assert.ok(!result.ok);
  assert.strictEqual(result.error, err);
  assert.deepStrictEqual(result.warnings, []);
});

test('engineering errors - error result with warnings', () => {
  const err = createEngineeringError('BUILD_FAILED', 'Build failed');
  const warn = createEngineeringWarning('WARN', 'warning');
  const result = createEngineeringErrorResult(err, [warn]);
  assert.ok(!result.ok);
  assert.strictEqual(result.warnings.length, 1);
});
