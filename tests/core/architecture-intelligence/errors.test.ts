import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  ARCHITECTURE_INTELLIGENCE_ERROR_CODES,
  isArchitectureIntelligenceErrorCode,
  createArchitectureIntelligenceError,
  createArchitectureIntelligenceWarning,
  createArchitectureIntelligenceResult,
} from '../../../src/core/architecture-intelligence/index.js';

describe('Architecture Intelligence Errors', () => {
  describe('error codes', () => {
    it('includes all required error codes', () => {
      assert.ok(ARCHITECTURE_INTELLIGENCE_ERROR_CODES.includes('ARCHITECTURE_PROJECT_NOT_FOUND'));
      assert.ok(ARCHITECTURE_INTELLIGENCE_ERROR_CODES.includes('ARCHITECTURE_ARTIFACT_NOT_FOUND'));
      assert.ok(ARCHITECTURE_INTELLIGENCE_ERROR_CODES.includes('REQUIREMENT_INVALID'));
      assert.ok(ARCHITECTURE_INTELLIGENCE_ERROR_CODES.includes('REQUIREMENT_CONFLICT'));
      assert.ok(ARCHITECTURE_INTELLIGENCE_ERROR_CODES.includes('REQUIREMENT_AMBIGUOUS'));
      assert.ok(ARCHITECTURE_INTELLIGENCE_ERROR_CODES.includes('DECISION_APPROVAL_REQUIRED'));
      assert.ok(ARCHITECTURE_INTELLIGENCE_ERROR_CODES.includes('ARCHITECTURE_DRIFT_DETECTED'));
      assert.ok(ARCHITECTURE_INTELLIGENCE_ERROR_CODES.includes('KNOWLEDGE_UPDATE_REJECTED'));
      assert.ok(ARCHITECTURE_INTELLIGENCE_ERROR_CODES.includes('ARTIFACT_VERSION_CONFLICT'));
    });

    it('isArchitectureIntelligenceErrorCode validates correctly', () => {
      assert.equal(isArchitectureIntelligenceErrorCode('ARCHITECTURE_PROJECT_NOT_FOUND'), true);
      assert.equal(isArchitectureIntelligenceErrorCode('INVALID_CODE'), false);
    });
  });

  describe('createArchitectureIntelligenceError', () => {
    it('creates frozen error with correct defaults', () => {
      const err = createArchitectureIntelligenceError(
        'ARCHITECTURE_PROJECT_NOT_FOUND',
        'Project not found'
      );
      assert.equal(err.code, 'ARCHITECTURE_PROJECT_NOT_FOUND');
      assert.equal(err.message, 'Project not found');
      assert.equal(err.retryable, false);
      assert.equal(err.severity, 'error');
      assert.equal(Object.isFrozen(err), true);
    });

    it('allows critical severity', () => {
      const err = createArchitectureIntelligenceError(
        'ARCHITECTURE_DRIFT_DETECTED',
        'Critical drift',
        Object.freeze({}),
        false,
        'critical'
      );
      assert.equal(err.severity, 'critical');
    });
  });

  describe('createArchitectureIntelligenceWarning', () => {
    it('creates frozen warning', () => {
      const warn = createArchitectureIntelligenceWarning('WARN_001', 'A warning');
      assert.equal(warn.code, 'WARN_001');
      assert.equal(warn.severity, 'warning');
      assert.equal(Object.isFrozen(warn), true);
    });
  });

  describe('createArchitectureIntelligenceResult', () => {
    it('creates successful result', () => {
      const result = createArchitectureIntelligenceResult(true, { value: 'ok' });
      assert.equal(result.ok, true);
      assert.equal(result.value, 'ok');
      assert.deepEqual(result.errors, []);
      assert.deepEqual(result.warnings, []);
    });

    it('creates failed result with errors', () => {
      const err = createArchitectureIntelligenceError('ARCHITECTURE_PROJECT_NOT_FOUND', 'Not found');
      const result = createArchitectureIntelligenceResult(false, { errors: [err] });
      assert.equal(result.ok, false);
      assert.equal(result.errors.length, 1);
      assert.equal(result.errors[0].code, 'ARCHITECTURE_PROJECT_NOT_FOUND');
    });
  });
});
