import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  createDurableExecutionWorker,
  createInMemoryDurableExecutionQueue,
} from '../../src/ai/durable-execution/index.js';

describe('durable execution queue and worker ports', () => {
  it('enqueues and leases executions in deterministic priority order', () => {
    const queue = createInMemoryDurableExecutionQueue();
    const worker = createDurableExecutionWorker('worker-1', queue);

    assert.equal(queue.enqueue({ executionId: 'exec-low', workflowInstanceId: 'workflow.instance.low', workflowId: 'workflow.low', workflowVersion: '1.0.0', enqueuedAt: '2026-01-01T00:00:01.000Z', priority: 0 }).ok, true);
    assert.equal(queue.enqueue({ executionId: 'exec-high', workflowInstanceId: 'workflow.instance.high', workflowId: 'workflow.high', workflowVersion: '1.0.0', enqueuedAt: '2026-01-01T00:00:02.000Z', priority: 10 }).ok, true);

    const claimed = worker.claimNext('2026-01-01T00:01:00.000Z', '2026-01-01T00:06:00.000Z');

    assert.equal(claimed.ok, true);
    assert.equal(claimed.value?.executionId, 'exec-high');
    assert.equal(claimed.value?.attempts, 1);
    assert.equal(claimed.value?.workerId, 'worker-1');
    assert.equal(queue.listQueued().map((item) => item.executionId).join(','), 'exec-low');
    assert.equal(queue.listLeased().map((item) => item.executionId).join(','), 'exec-high');
  });

  it('supports worker release and ack without broker-specific behavior', () => {
    const queue = createInMemoryDurableExecutionQueue();
    const worker = createDurableExecutionWorker('worker-1', queue);

    queue.enqueue({ executionId: 'exec-1', workflowInstanceId: 'workflow.instance.1', workflowId: 'workflow.test', workflowVersion: '1.0.0', enqueuedAt: '2026-01-01T00:00:00.000Z' });
    assert.equal(worker.claimNext('2026-01-01T00:01:00.000Z', '2026-01-01T00:06:00.000Z').value?.attempts, 1);

    const released = worker.release('exec-1');
    assert.equal(released.ok, true);
    assert.equal(released.value?.attempts, 1);

    assert.equal(worker.claimNext('2026-01-01T00:02:00.000Z', '2026-01-01T00:07:00.000Z').value?.attempts, 2);
    const completed = worker.complete('exec-1');

    assert.equal(completed.ok, true);
    assert.equal(queue.listQueued().length, 0);
    assert.equal(queue.listLeased().length, 0);
  });

  it('rejects duplicate and unsafe queue payloads', () => {
    const queue = createInMemoryDurableExecutionQueue();
    const input = { executionId: 'exec-1', workflowInstanceId: 'workflow.instance.1', workflowId: 'workflow.test', workflowVersion: '1.0.0', enqueuedAt: '2026-01-01T00:00:00.000Z' };

    assert.equal(queue.enqueue(input).ok, true);
    assert.equal(queue.enqueue(input).ok, false);
    assert.equal(queue.enqueue({ ...input, executionId: 'exec-unsafe', metadata: Object.freeze({ rawPrompt: 'do not persist' }) }).ok, false);
  });

  it('does not claim executions before their caller-provided availability time', () => {
    const queue = createInMemoryDurableExecutionQueue();
    const worker = createDurableExecutionWorker('worker-1', queue);

    queue.enqueue({ executionId: 'exec-delayed', workflowInstanceId: 'workflow.instance.delayed', workflowId: 'workflow.delayed', workflowVersion: '1.0.0', enqueuedAt: '2026-01-01T00:00:00.000Z', availableAt: '2026-01-01T00:10:00.000Z' });

    assert.equal(worker.claimNext('2026-01-01T00:05:00.000Z', '2026-01-01T00:06:00.000Z').value, undefined);
    assert.equal(worker.claimNext('2026-01-01T00:10:00.000Z', '2026-01-01T00:15:00.000Z').value?.executionId, 'exec-delayed');
  });
});
