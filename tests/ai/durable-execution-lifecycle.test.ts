import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  DURABLE_EXECUTION_STATUSES,
  canTransitionDurableExecutionStatus,
  deterministicDurableExecutionId,
  deterministicWorkflowId,
  deterministicWorkflowInstanceId,
  resolveDurableRetryDelayMs,
  shouldRetryDurableError,
  validateDurableExecutionTransition,
} from '../../src/ai/durable-execution/index.js';

describe('durable execution lifecycle', () => {
  it('defines stable statuses and deterministic identifiers', () => {
    assert.ok(DURABLE_EXECUTION_STATUSES.includes('waiting_for_approval'));
    assert.ok(DURABLE_EXECUTION_STATUSES.includes('compensated'));
    const workflowId = deterministicWorkflowId('Architecture', 'Review');
    const instanceId = deterministicWorkflowInstanceId(workflowId, 1);
    assert.equal(workflowId, 'workflow.architecture.review');
    assert.equal(instanceId, 'workflow.instance.workflow.architecture.review.000001');
    assert.equal(deterministicDurableExecutionId(instanceId, 2), 'durable.execution.workflow.instance.workflow.architecture.review.000001.000002');
  });

  it('allows bounded workflow transitions and rejects terminal transitions', () => {
    assert.equal(canTransitionDurableExecutionStatus('pending', 'running'), true);
    assert.equal(canTransitionDurableExecutionStatus('running', 'waiting_for_approval'), true);
    assert.equal(canTransitionDurableExecutionStatus('failed', 'retrying'), true);
    assert.equal(canTransitionDurableExecutionStatus('completed', 'running'), false);

    const rejected = validateDurableExecutionTransition({ executionId: 'exec-1', from: 'completed', to: 'running' });
    assert.equal(rejected.valid, false);
    assert.ok(rejected.errors.some((error) => error.code === 'WORKFLOW_INVALID_STATE'));
  });

  it('calculates deterministic retry decisions without unbounded retry', () => {
    assert.equal(resolveDurableRetryDelayMs(1), 100);
    assert.equal(resolveDurableRetryDelayMs(5), 100);
    assert.equal(shouldRetryDurableError({ attempt: 1, errorCode: 'WORKFLOW_STEP_FAILED' }), true);
    assert.equal(shouldRetryDurableError({ attempt: 3, errorCode: 'WORKFLOW_STEP_FAILED' }), false);
    assert.equal(shouldRetryDurableError({ attempt: 1, errorCode: 'AUTHORIZATION_ERROR' }), false);
    assert.equal(shouldRetryDurableError({ attempt: 1, errorCode: 'VALIDATION_ERROR' }), false);
  });
});
