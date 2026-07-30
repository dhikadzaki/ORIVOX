import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  createDurableExecutionService,
  deterministicDurableExecutionId,
  deterministicWorkflowInstanceId,
} from '../../src/ai/durable-execution/index.js';
import { durableTimestamp, sampleWorkflowDefinition } from './durable-execution-test-helpers.js';

describe('durable execution service', () => {
  it('starts executions idempotently and preserves workflow/session separation', () => {
    const workflow = sampleWorkflowDefinition();
    const workflowInstanceId = deterministicWorkflowInstanceId(workflow.workflowId, 1);
    const executionId = deterministicDurableExecutionId(workflowInstanceId, 1);
    const service = createDurableExecutionService();

    const started = service.startExecution({ executionId, workflowInstanceId, workflow, sessionId: 'session.workflow.000001', timestamp: durableTimestamp, idempotencyKey: 'start-1' });
    const duplicate = service.startExecution({ executionId: 'different-execution', workflowInstanceId, workflow, timestamp: durableTimestamp, idempotencyKey: 'start-1' });

    assert.equal(started.ok, true);
    assert.equal(started.state?.status, 'running');
    assert.equal(started.state?.sessionId, 'session.workflow.000001');
    assert.equal(started.state?.events[0]?.eventType, 'workflow.execution.started');
    assert.equal(duplicate.ok, true);
    assert.equal(duplicate.state?.executionId, executionId);
    assert.equal(duplicate.metadata.idempotencyReused, true);
  });

  it('coordinates checkpoint, recovery, replay, and terminal completion without rerunning side effects', () => {
    const workflow = sampleWorkflowDefinition();
    const workflowInstanceId = deterministicWorkflowInstanceId(workflow.workflowId, 2);
    const executionId = deterministicDurableExecutionId(workflowInstanceId, 1);
    const service = createDurableExecutionService();

    assert.equal(service.startExecution({ executionId, workflowInstanceId, workflow, timestamp: durableTimestamp }).ok, true);
    const claimed = service.claimStep(executionId, 'inspect', 'worker-1', '2026-01-01T00:05:00.000Z', '2026-01-01T00:01:00.000Z');
    assert.equal(claimed.ok, true);
    assert.equal(claimed.value?.leaseOwner, 'worker-1');

    const checkpoint = service.saveCheckpoint({ executionId, stepId: 'inspect', timestamp: '2026-01-01T00:02:00.000Z', payload: Object.freeze({ inspected: true }) });
    assert.equal(checkpoint.ok, true);
    assert.match(checkpoint.value?.checksum ?? '', /^sha256:/u);
    assert.equal(service.recoverFromLatestCheckpoint(executionId).ok, true);

    assert.equal(service.completeExecution(executionId, '2026-01-01T00:03:00.000Z').state?.status, 'completed');
    const replayed = service.replayExecution(executionId);
    assert.equal(replayed.ok, true);
    assert.equal(replayed.state?.status, 'completed');
    assert.equal(replayed.replayedEvents.at(-1)?.status, 'completed');
    assert.doesNotThrow(() => JSON.stringify(replayed.state));
  });

  it('enforces state transitions and lease conflicts', () => {
    const workflow = sampleWorkflowDefinition();
    const workflowInstanceId = deterministicWorkflowInstanceId(workflow.workflowId, 3);
    const executionId = deterministicDurableExecutionId(workflowInstanceId, 1);
    const service = createDurableExecutionService();

    service.startExecution({ executionId, workflowInstanceId, workflow, timestamp: durableTimestamp });
    assert.equal(service.claimStep(executionId, 'inspect', 'worker-1', '2026-01-01T00:05:00.000Z', durableTimestamp).ok, true);
    const conflict = service.claimStep(executionId, 'inspect', 'worker-2', '2026-01-01T00:05:00.000Z', durableTimestamp);
    assert.equal(conflict.ok, false);
    assert.ok(conflict.errors.some((error) => error.code === 'CONCURRENCY_CONFLICT'));

    service.completeExecution(executionId, '2026-01-01T00:06:00.000Z');
    assert.equal(service.pauseExecution(executionId, '2026-01-01T00:07:00.000Z').ok, false);
  });
});
