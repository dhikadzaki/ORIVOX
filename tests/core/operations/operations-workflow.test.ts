import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createOpsWorkflowService } from '../../../src/core/operations/index.js';

describe('Autonomous Operations Workflow (4.6X)', () => {
  it('creates and advances through workflow stages', () => {
    const svc = createOpsWorkflowService();
    const created = svc.createWorkflow('wf.incident.001', 'inc.001');
    assert.equal(created.ok, true);
    assert.equal(created.value?.currentStage, 'observe');
    assert.equal(created.value?.status, 'running');

    const a1 = svc.advanceStage('wf.incident.001');
    assert.equal(a1.ok, true);
    assert.equal(a1.value?.currentStage, 'validate');

    const a2 = svc.advanceStage('wf.incident.001');
    assert.equal(a2.value?.currentStage, 'assess_health');
  });

  it('pauses and resumes workflows', () => {
    const svc = createOpsWorkflowService();
    svc.createWorkflow('wf.test.001');

    const paused = svc.pauseWorkflow('wf.test.001');
    assert.equal(paused.ok, true);
    assert.equal(paused.value?.status, 'paused');

    const resumed = svc.resumeWorkflow('wf.test.001');
    assert.equal(resumed.ok, true);
    assert.equal(resumed.value?.status, 'running');
  });

  it('completes workflow at final stage and rejects invalid ops', () => {
    const svc = createOpsWorkflowService();
    svc.createWorkflow('wf.complete.001');

    for (let i = 0; i < 11; i++) svc.advanceStage('wf.complete.001');
    const final = svc.advanceStage('wf.complete.001');
    assert.equal(final.ok, true);
    assert.equal(final.value?.status, 'completed');

    const alreadyDone = svc.advanceStage('wf.complete.001');
    assert.equal(alreadyDone.ok, false);

    const notFound = svc.getWorkflow('wf.nonexistent');
    assert.equal(notFound.ok, false);
  });
});
