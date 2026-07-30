import {
  DURABLE_EXECUTION_SCHEMA_VERSION,
  createDurableExecutionMetadata,
  deterministicDurableExecutionId,
  deterministicWorkflowId,
  deterministicWorkflowInstanceId,
  type DurableExecutionState,
  type WorkflowDefinition,
} from '../../src/ai/durable-execution/index.js';

export const durableTimestamp = '2026-01-01T00:00:00.000Z';

export const sampleWorkflowDefinition = (): WorkflowDefinition => Object.freeze({
  schemaVersion: DURABLE_EXECUTION_SCHEMA_VERSION,
  workflowId: deterministicWorkflowId('test', 'architecture-review'),
  version: '1.0.0',
  title: 'Architecture review workflow',
  steps: Object.freeze([
    Object.freeze({ stepId: 'inspect', title: 'Inspect repository', dependsOn: Object.freeze([]), sideEffect: false, metadata: Object.freeze({}) }),
    Object.freeze({ stepId: 'validate', title: 'Validate output', dependsOn: Object.freeze(['inspect']), sideEffect: false, metadata: Object.freeze({}) }),
    Object.freeze({ stepId: 'publish-summary', title: 'Publish safe summary', dependsOn: Object.freeze(['validate']), sideEffect: true, compensationStepId: 'compensate-summary', metadata: Object.freeze({}) }),
    Object.freeze({ stepId: 'compensate-summary', title: 'Record compensation', dependsOn: Object.freeze([]), sideEffect: true, metadata: Object.freeze({}) }),
  ]),
  metadata: createDurableExecutionMetadata({ source: 'durable-test' }),
});

export const sampleDurableExecutionState = (): DurableExecutionState => {
  const workflow = sampleWorkflowDefinition();
  const workflowInstanceId = deterministicWorkflowInstanceId(workflow.workflowId, 1);
  return Object.freeze({
    schemaVersion: DURABLE_EXECUTION_SCHEMA_VERSION,
    executionId: deterministicDurableExecutionId(workflowInstanceId, 1),
    workflowInstanceId,
    workflowId: workflow.workflowId,
    workflowVersion: workflow.version,
    status: 'running',
    version: 1,
    createdAt: durableTimestamp,
    updatedAt: durableTimestamp,
    workflow,
    steps: Object.freeze(workflow.steps.map((step) => Object.freeze({ stepId: step.stepId, status: 'pending' as const, attempt: 0, metadata: Object.freeze({}) }))),
    events: Object.freeze([]),
    checkpoints: Object.freeze([]),
    metadata: createDurableExecutionMetadata({ source: 'durable-test' }),
  });
};
